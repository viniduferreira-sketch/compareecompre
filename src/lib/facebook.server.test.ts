import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { facebookTick, sendFacebookPost } from './facebook.server';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const post = { id: 'test-id', text: 'Post manual', image_url: null, link_url: null, attempted_at: '2026-11-23T23:00:00Z', created_at: '2026-11-23T22:00:00Z' };
function database(rows: unknown[] = [post]) {
  const updates: unknown[] = [];
  const from = vi.fn(() => ({ update: (value: unknown) => { updates.push(value); return { eq: () => ({ eq: async () => ({ error: null }) }) }; } }));
  const rpc = vi.fn(async () => ({ data: rows, error: null }));
  return { db: { rpc, from } as unknown as SupabaseClient<Database>, updates, rpc, from };
}
function configured() { vi.stubEnv('FACEBOOK_PAGE_ID', '123'); vi.stubEnv('FACEBOOK_PAGE_ACCESS_TOKEN', 'test-only-not-a-real-credential'); }
describe('Facebook dispatch persistence', () => {
  it('publishes an immediate post using its saved external image URL', async () => {
    configured();
    const image_url = 'https://compareecompre.com/logos/awin-kabum.png';
    const { db, updates } = database([{ ...post, image_url }]);
    const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(String(_url)).toBe('https://graph.facebook.com/v27.0/123/photos');
      expect(new URLSearchParams(String(init?.body)).get('url')).toBe(image_url);
      return new Response(JSON.stringify({ post_id: '123_789' }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetch);
    expect(await sendFacebookPost(db, post.id)).toEqual({ status: 'publicado', postId: '123_789' });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(updates[0]).toMatchObject({ facebook_post_id: '123_789' });
  });
  it('uses the saved external image URL during automatic scheduled dispatch', async () => {
    configured();
    const image_url = 'https://compareecompre.com/logos/awin-kabum.png';
    const { db, from, updates } = database([{ ...post, image_url }]);
    const limit = async () => ({ data: [{ id: post.id }], error: null });
    const order = () => ({ limit });
    const lte = () => ({ order });
    const eq = () => ({ lte });
    from.mockImplementationOnce(() => ({ select: () => ({ eq }) }) as unknown as ReturnType<typeof from>);
    const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(_url).toBe('https://graph.facebook.com/v27.0/123/photos');
      expect(new URLSearchParams(String(init?.body)).get('url')).toBe(image_url);
      return new Response(JSON.stringify({ post_id: '123_790' }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetch);
    expect(await facebookTick(db)).toEqual({ configured: true, processed: 1, outcomes: [{ status: 'publicado', postId: '123_790' }] });
    expect(updates[0]).toMatchObject({ facebook_post_id: '123_790' });
  });
  it('leaves scheduled posts untouched when credentials are pending', async () => {
    vi.stubEnv('FACEBOOK_PAGE_ID', ''); vi.stubEnv('FACEBOOK_PAGE_ACCESS_TOKEN', '');
    const { db, rpc, from } = database();
    expect(await facebookTick(db)).toEqual({ configured: false, processed: 0 });
    expect((await sendFacebookPost(db, post.id)).status).toBe('aguardando');
    expect(rpc).not.toHaveBeenCalled(); expect(from).not.toHaveBeenCalled();
  });
  it('only sends a post claimed exclusively by this worker', async () => {
    configured(); const { db } = database([]); const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    expect((await sendFacebookPost(db, post.id)).status).toBe('aguardando'); expect(fetch).not.toHaveBeenCalled();
  });
  it('stores published status and provider post id after success', async () => {
    configured(); const { db, updates } = database();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id: '123_456' }), { status: 200 })));
    expect(await sendFacebookPost(db, post.id)).toEqual({ status: 'publicado', postId: '123_456' });
    expect(updates[0]).toMatchObject({ status: 'publicado', facebook_post_id: '123_456', error_message: null });
  });
  it('stores the actual Facebook error after exactly two failed attempts', async () => {
    configured(); const { db, updates } = database();
    const fetch = vi.fn(async () => new Response(JSON.stringify({ error: { message: 'Missing pages_manage_posts permission' } }), { status: 403 }));
    vi.stubGlobal('fetch', fetch); const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect((await sendFacebookPost(db, post.id)).status).toBe('falhou');
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(updates[0]).toMatchObject({ status: 'falhou', error_message: 'Facebook [403]: Missing pages_manage_posts permission' });
    } finally { log.mockRestore(); }
  });
});