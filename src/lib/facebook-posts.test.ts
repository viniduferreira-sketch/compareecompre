import { describe, expect, it, vi } from 'vitest';
import { facebookPostSchema, facebookPayload, resolveFacebookImage, publishWithRetry, FacebookRejectedError, redactFacebookError } from './facebook-posts';

const base = { text: 'Oferta escrita manualmente', image_url: '', link_url: '', scheduled_at: '2099-01-01T12:00:00-03:00', publish_now: false };
describe('Facebook manual publishing', () => {
  const publicImage = 'https://compareecompre.com/logos/awin-kabum.png';
  it('accepts an optional image URL for a scheduled post', () => expect(facebookPostSchema.parse({ ...base, image_url: publicImage }).image_url).toBe(publicImage));
  it('accepts an image URL for immediate publication without upload', () => expect(facebookPostSchema.parse({ ...base, image_url: publicImage, publish_now: true, scheduled_at: null }).image_url).toBe(publicImage));
  it('prefers the uploaded image when both inputs are filled', () => expect(resolveFacebookImage('/api/public/blog-image/a.webp', publicImage)).toBe('/api/public/blog-image/a.webp'));
  it('uses the link without an uploaded file', () => expect(resolveFacebookImage('', ` ${publicImage} `)).toBe(publicImage));
  it('sends the external URL unchanged to the photos API', () => expect(facebookPayload({ text: base.text, image_url: publicImage, link_url: null })).toEqual({ endpoint: 'photos', body: { url: publicImage, caption: base.text, published: 'true' } }));
  it.each(['javascript:alert(1)', 'https://user:password@example.com/a.png', '//example.com/a.png', 'not a URL'])('rejects unsafe or invalid image URL %s', image_url => expect(facebookPostSchema.safeParse({ ...base, image_url }).success).toBe(false));
  it('requires post text', () => expect(facebookPostSchema.safeParse({ ...base, text: ' ' }).success).toBe(false));
  it('requires a future date for scheduling', () => expect(facebookPostSchema.safeParse({ ...base, scheduled_at: '2020-01-01T00:00:00Z' }).success).toBe(false));
  it('allows immediate publication without a schedule', () => expect(facebookPostSchema.safeParse({ ...base, publish_now: true, scheduled_at: null }).success).toBe(true));
  it('publishes no-image posts through feed with optional link', () => expect(facebookPayload({ text: base.text, image_url: null, link_url: 'https://compareecompre.com/blog' })).toEqual({ endpoint: 'feed', body: { message: base.text, link: 'https://compareecompre.com/blog', published: 'true' } }));
  it('publishes one image through photos and preserves the link in caption', () => expect(facebookPayload({ text: base.text, image_url: '/api/public/blog-image/a.webp', link_url: 'https://compareecompre.com/ofertas' })).toEqual({ endpoint: 'photos', body: { url: 'https://compareecompre.com/api/public/blog-image/a.webp', caption: `${base.text}\n\nhttps://compareecompre.com/ofertas`, published: 'true' } }));
  it('retries exactly once after one second on rejection', async () => { const send = vi.fn().mockRejectedValueOnce(new FacebookRejectedError('Quota')).mockResolvedValue('123'); const wait = vi.fn().mockResolvedValue(undefined); expect(await publishWithRetry(send, vi.fn(), wait)).toBe('123'); expect(send).toHaveBeenCalledTimes(2); expect(wait).toHaveBeenCalledWith(1000); });
  it('does not try a third time', async () => { const send = vi.fn().mockRejectedValue(new FacebookRejectedError('Denied')); await expect(publishWithRetry(send, vi.fn(), vi.fn().mockResolvedValue(undefined))).rejects.toThrow('Denied'); expect(send).toHaveBeenCalledTimes(2); });
  it('does not resend if a lost response was actually published', async () => { const send = vi.fn().mockRejectedValue(new Error('Network')); expect(await publishWithRetry(send, async () => 'existing')).toBe('existing'); expect(send).toHaveBeenCalledTimes(1); });
  it('never retries when reconciliation is unavailable', async () => { const send = vi.fn().mockRejectedValue(new Error('Network')); await expect(publishWithRetry(send, async () => { throw new Error('Unknown outcome'); })).rejects.toThrow('Unknown outcome'); expect(send).toHaveBeenCalledTimes(1); });
  it('preserves the actual error but removes credentials', () => expect(redactFacebookError(new Error('Permission denied for fake-token'), 'fake-token')).toBe('Permission denied for [credencial removida]'));
});