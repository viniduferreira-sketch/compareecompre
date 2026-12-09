import { fileURLToPath } from 'node:url';

export default {
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Skip Start's RPC transform so the overview handler can be tested directly.
  test: { include: ['src/lib/admin-dashboard.snapshot.test.ts'] },
};
