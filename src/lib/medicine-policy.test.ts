import { describe, expect, it } from 'vitest';
import { isMedicine } from './medicine-policy';

describe('medicines are hidden from the site', () => {
  it('a dose in mg/mcg or a pharmaceutical form marks a medicine', () => {
    expect(isMedicine({ title: 'Pregabalina 150mg 30 Cápsulas Duras Eurofarma' })).toBe(true);
    expect(isMedicine({ title: 'Selozok 25mg 30 Comprimidos Revestidos' })).toBe(true);
    expect(isMedicine({ title: 'Vitamina B12 500mcg' })).toBe(true);
    expect(isMedicine({ title: 'Dipirona Gotas 20ml' })).toBe(true);
    expect(isMedicine({ title: 'Xarope Expectorante Infantil 120ml' })).toBe(true);
  });
  it("the store's medicine category marks a medicine", () => {
    expect(isMedicine({ title: 'Cataflampro Emulgel 30g', category: 'medicines' })).toBe(true);
  });
  it('health devices stay listed', () => {
    expect(isMedicine({ title: 'Massageador para pés Foot Zen Genis Relax Polishop', category: 'medicines' })).toBe(false);
    expect(isMedicine({ title: 'Termômetro Digital Clínico G-Tech' })).toBe(false);
  });
  it('look-alikes are not medicines', () => {
    expect(isMedicine({ title: 'Café em Cápsulas Nespresso 10 Cápsulas' })).toBe(false);
    expect(isMedicine({ title: 'Refil para Secador de Ar Comprimido 1Kg' })).toBe(false);
    expect(isMedicine({ title: 'Conversor Genérico do Painel Frontal de Gabinete' })).toBe(false);
    expect(isMedicine({ title: 'Whey Protein Concentrado 900g' })).toBe(false);
  });
});
