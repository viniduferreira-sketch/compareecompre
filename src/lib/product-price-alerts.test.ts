import { describe, expect, it } from 'vitest';
import { alertSignupAction, priceDropReached, productPriceAlertSchema } from './product-price-alerts';

describe('product price alerts', () => {
  it('fires only when the price falls 5% or more', () => {
    expect(priceDropReached(100, 95)).toBe(true);
    expect(priceDropReached(100, 80)).toBe(true);
    expect(priceDropReached(100, 95.01)).toBe(false);
    expect(priceDropReached(100, 100)).toBe(false);
    expect(priceDropReached(100, 0)).toBe(false);
  });
  it('reuses an existing alert instead of creating another', () => {
    expect(alertSignupAction({ id: 'a', status: 'active' })).toBe('keep');
    expect(alertSignupAction({ id: 'a', status: 'cancelled' })).toBe('reactivate');
    expect(alertSignupAction(null)).toBe('create');
  });
  it('requires explicit consent and a valid e-mail', () => {
    expect(productPriceAlertSchema.safeParse({ email: 'A@B.com', consent: true, productId: 'MLB123' }).success).toBe(true);
    expect(productPriceAlertSchema.safeParse({ email: 'a@b.com', consent: false, productId: 'MLB123' }).success).toBe(false);
    expect(productPriceAlertSchema.safeParse({ email: 'nao-e-email', consent: true, productId: 'MLB123' }).success).toBe(false);
  });
});
