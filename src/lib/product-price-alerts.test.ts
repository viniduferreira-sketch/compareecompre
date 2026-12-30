import { publicProductId } from './product-code';
import { describe, expect, it } from 'vitest';
import { alertCheckAction, confirmationResendAllowed, pendingAlertExpired, alertSignupAction, priceDropReached, productAlertUrl, productPriceAlertSchema } from './product-price-alerts';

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
  it('notifies only available products that dropped 5% or more', () => {
    expect(alertCheckAction({ referencePrice: 200, currentPrice: 190, available: true })).toBe('notify');
    expect(alertCheckAction({ referencePrice: 200, currentPrice: 191, available: true })).toBe('wait');
    expect(alertCheckAction({ referencePrice: 200, currentPrice: 150, available: false })).toBe('wait');
    expect(alertCheckAction({ referencePrice: 200, currentPrice: null, available: true })).toBe('wait');
  });
  it('links to the product page on the site without naming the partner network', () => {
    const url = productAlertUrl(publicProductId('awin-30511-46828802580', 'Fone Bluetooth JBL Tune 520BT'));
    expect(url).toMatch(/^https:\/\/compareecompre\.com\/produto\/fone-bluetooth-jbl-tune-520bt-[0-9a-z]{12}$/);
    expect(url).not.toContain('awin');
  });
  it('deletes pending alerts only after 7 days without confirmation', () => {
    const now = new Date('2026-11-17T12:00:00Z');
    expect(pendingAlertExpired('2026-11-10T13:00:00Z', now)).toBe(false);
    expect(pendingAlertExpired('2026-11-10T11:00:00Z', now)).toBe(true);
    expect(pendingAlertExpired(null, now)).toBe(true);
  });
  it('does not resend the confirmation e-mail within 10 minutes', () => {
    const now = new Date('2026-11-17T12:00:00Z');
    expect(confirmationResendAllowed('2026-11-17T11:55:00Z', now)).toBe(false);
    expect(confirmationResendAllowed('2026-11-17T11:50:00Z', now)).toBe(true);
    expect(confirmationResendAllowed(null, now)).toBe(true);
  });
});
