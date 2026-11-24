import { afterEach, describe, expect, it, vi } from 'vitest';
import { readProductIndexingPermission } from './product-indexing.server';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('./blog-public.server', () => ({ blogPublicClient: () => ({ rpc }) }));

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); rpc.mockReset(); });

describe('single-product indexing permission', () => {
  const configure = () => {
    vi.stubEnv('SUPABASE_URL', 'https://example.invalid');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'public-test-key');
  };
  it('reads only a scalar decision for the exact product, never lists settings', async () => {
    configure();
    rpc.mockResolvedValue({ data: true, error: null });
    expect(await readProductIndexingPermission('awin-123')).toBe(true);
    expect(rpc).toHaveBeenCalledWith('product_indexing_permission', { _object_id: 'awin-123' });
  });
  it('keeps default noindex for an unapproved product', async () => {
    configure();
    rpc.mockResolvedValue({ data: false, error: null });
    expect(await readProductIndexingPermission('new-product')).toBe(false);
  });
  it('fails closed when the permission query fails', async () => {
    configure();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { message: 'Unavailable' } });
    expect(await readProductIndexingPermission('awin-123')).toBe(false);
  });
});