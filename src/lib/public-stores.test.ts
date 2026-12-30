import { describe, expect, it } from 'vitest';
import { registeredStoreLogo } from './public-stores.queries';

const identities = {
  'Lego BR': { name: 'Lego BR', logo_url: '/logos/awin-lego-br.webp', description: null },
  'Friopeças': { name: 'Friopeças', logo_url: '/logos/lomadee-friopecas.png', description: null },
  'Sem Logo': { name: 'Sem Logo', logo_url: null, description: null },
};

describe('registeredStoreLogo', () => {
  it('uses the logo registered for the store, as Lojas monitoradas does', () => {
    expect(registeredStoreLogo(identities, 'Lego BR')).toBe('/logos/awin-lego-br.webp');
  });
  it('matches the store ignoring case and accents', () => {
    expect(registeredStoreLogo(identities, 'friopecas')).toBe('/logos/lomadee-friopecas.png');
  });
  it('returns nothing for stores without a logo, so initials stay', () => {
    expect(registeredStoreLogo(identities, 'Sem Logo')).toBeNull();
    expect(registeredStoreLogo(identities, 'Loja Desconhecida')).toBeNull();
    expect(registeredStoreLogo(undefined, 'Lego BR')).toBeNull();
  });
});
