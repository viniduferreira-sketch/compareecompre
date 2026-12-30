import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-start', () => ({ createServerFn: () => ({ middleware: () => ({ handler: (handler: unknown) => handler }) }) }));
vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: vi.fn() }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
const from = vi.fn();
const rpc = vi.fn();
beforeEach(() => { from.mockReset(); rpc.mockReset(); });

function context(admin: boolean) {
 from.mockImplementation((table: string) => {
  if (table === 'user_roles') return { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: admin ? { role: 'admin' } : null, error: null }) }) }) }) };
  if (table === 'catalog_imports') return { select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [], error: null }) }) }) }) };
  throw new Error(`Unexpected table: ${table}`);
 });
 rpc.mockImplementation(async (name: string) => {
  if (name === 'admin_dashboard_metrics') return { data: { clicks7: 2, clicks30: 7, subscribers: 1, daily: [] }, error: null };
  if (name === 'admin_catalog_summary') return { data: { total: 238688, activeStores: 51, sources: [{ label: 'awin', count: 215893 }], stores: [], distribution: [], catalogUpdatedAt: '2026-12-09T01:00:00Z' }, error: null };
  throw new Error(`Unexpected RPC: ${name}`);
 });
 return { supabase: { from, rpc }, userId: 'admin-test' };
}

it('opening or refreshing the overview reads saved counts, never catalog search or product rows', async () => {
 const { getAdminDashboard } = await import('./admin-dashboard.functions');
 const handler = getAdminDashboard as unknown as (input: { context: ReturnType<typeof context> }) => Promise<{ total: number; activeStores: number }>;
 const ctx = context(true);
 for (let i = 0; i < 2; i++) {
  const result = await handler({ context: ctx });
  expect(result.total).toBe(238688);
  expect(result.activeStores).toBe(51);
 }
 expect(rpc.mock.calls.map(call => call[0])).toEqual(['admin_dashboard_metrics', 'admin_catalog_summary', 'admin_dashboard_metrics', 'admin_catalog_summary']);
 expect(from.mock.calls.every(call => ['user_roles', 'catalog_imports'].includes(String(call[0])))).toBe(true);
});

it('ordinary users cannot read administrative counts', async () => {
 const { getAdminDashboard } = await import('./admin-dashboard.functions');
 const handler = getAdminDashboard as unknown as (input: { context: ReturnType<typeof context> }) => Promise<unknown>;
 await expect(handler({ context: context(false) })).rejects.toThrow('Acesso restrito');
 expect(rpc).not.toHaveBeenCalled();
});
