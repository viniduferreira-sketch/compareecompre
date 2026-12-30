import { describe, expect, it } from 'vitest';
import { Route } from '../routes/cupons';

describe('endereço antigo de cupons', () => {
  it('redireciona permanentemente para Ofertas', () => {
    const beforeLoad = Route.options.beforeLoad;
    expect(beforeLoad).toBeTypeOf('function');
    if (!beforeLoad) throw new Error('Redirecionamento ausente');
    let result: unknown;
    try { Reflect.apply(beforeLoad, undefined, []); } catch (redirect) { result = redirect; }
    expect(result).toMatchObject({ options: { to: '/ofertas', statusCode: 301 } });
  });
  it('não inclui o endereço antigo no sitemap', () => {
    expect(Route.options.staticData?.sitemap).toBe(false);
  });
});
