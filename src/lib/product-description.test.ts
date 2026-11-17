import { describe, expect, it } from 'vitest';
import { descriptionBlocks, DESCRIPTION_SUMMARY_BLOCKS } from './product-description';
import { priceVerdictText } from './price-history-stats';

describe('store description', () => {
  it('turns "TÍTULO EM CAIXA ALTA – texto" passages into topics with the title separated', () => {
    const blocks = descriptionBlocks('Conjunto colecionável LEGO® HARRY POTTER™ – Comemore o aniversário. HEDWIG™ E 3 MINIFIGURAS – Construa a coruja.\nFUNÇÕES DIVERTIDAS – Gire os botões. DIMENSÕES – Mede 24 cm.');
    expect(blocks).toEqual([
      { kind: 'text', text: 'Conjunto colecionável LEGO® HARRY POTTER™ – Comemore o aniversário.' },
      { kind: 'topic', title: 'HEDWIG™ E 3 MINIFIGURAS', text: 'Construa a coruja.' },
      { kind: 'topic', title: 'FUNÇÕES DIVERTIDAS', text: 'Gire os botões.' },
      { kind: 'topic', title: 'DIMENSÕES', text: 'Mede 24 cm.' },
    ]);
  });
  it('keeps ordinary paragraphs as they are and shows two before "Ver descrição completa"', () => {
    expect(DESCRIPTION_SUMMARY_BLOCKS).toBe(2);
    expect(descriptionBlocks('Um.\nDois – três.\nQuatro.')).toEqual([
      { kind: 'text', text: 'Um.' }, { kind: 'text', text: 'Dois – três.' }, { kind: 'text', text: 'Quatro.' },
    ]);
  });
});

describe('price verdict', () => {
  it('says how far the current price is from the registered average', () => {
    expect(priceVerdictText(-12)).toBe('Preço 12% abaixo da média');
    expect(priceVerdictText(8)).toBe('Preço 8% acima da média');
    expect(priceVerdictText(0)).toBe('Preço igual à média');
    expect(priceVerdictText(null)).toBeNull();
  });
});
