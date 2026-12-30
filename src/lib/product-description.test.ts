import { describe, expect, it } from 'vitest';
import { descriptionBlocks, DESCRIPTION_SUMMARY_BLOCKS } from './product-description';
import { priceVerdictText } from './price-history-stats';

describe('store description', () => {
  it('recovers the glued Nike sentence and heading without adding content', () => {
    expect(descriptionBlocks('Melhora a sensacao ao usar.Tracao projetadaUma fina camada oferece aderencia.')).toEqual([
      { kind: 'text', text: 'Melhora a sensacao ao usar.' },
      { kind: 'text', text: 'Tracao projetada' },
      { kind: 'text', text: 'Uma fina camada oferece aderencia.' },
    ]);
  });
  it('separates individual sentences inside existing paragraphs', () => {
    expect(descriptionBlocks('Primeira frase. Segunda frase.\nTerceira frase.')).toHaveLength(3);
  });
  it('separates the real Nike warning from its heading', () => {
    expect(descriptionBlocks('Detalhes do produtoNão deve ser usada como equipamento de proteção individual (EPI)')).toEqual([
      { kind: 'text', text: 'Detalhes do produto' },
      { kind: 'text', text: 'Não deve ser usada como equipamento de proteção individual (EPI)' },
    ]);
  });
  it('preserves decimal values and mixed-case product names', () => {
    expect(descriptionBlocks('Nike AirMax e iPhone com tela de 6.7 polegadas. Peso 1,5 kg.')).toEqual([
      { kind: 'text', text: 'Nike AirMax e iPhone com tela de 6.7 polegadas.' },
      { kind: 'text', text: 'Peso 1,5 kg.' },
    ]);
  });
  it('keeps encoded HTML breaks and strips executable partner markup', () => {
    expect(descriptionBlocks('&lt;p&gt;Conforto.&lt;/p&gt;&lt;p&gt;Tração.&lt;/p&gt;<script>alert(1)</script>')).toEqual([
      { kind: 'text', text: 'Conforto.' }, { kind: 'text', text: 'Tração.' },
    ]);
  });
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
