import { describe, expect, it } from 'vitest';
import { presentationSpecs } from './product-presentation-specs';
import { productInsights, historyContext, purchaseValue } from './product-insights';
import { FEED_CATEGORY_PT, productCategoryLabel } from './product-category-label';
import { DEPARTMENTS } from './departments';
import { TYPE_RULES } from './product-taxonomy';

describe('product presentation across partners', () => {
  for (const source of ['mercadolivre', 'awin', 'lomadee']) {
    it(`${source}: extracts labelled and prose specs without overwriting native values`, () => {
      const rows = presentationSpecs([{ name: 'Capacidade', value: '2 L', source }], 'Capacidade: 5 L; Material: Aço inox; Garantia: 12 meses. Potência de 1500 W. Voltagem: 220 V', source);
      expect(rows.find(r => r.name === 'Capacidade')?.value).toBe('2 L');
      expect(rows.find(r => r.name === 'Material')?.value).toBe('Aço inox');
      expect(rows.find(r => r.name === 'Potência')?.value).toBe('1500 W');
      expect(rows.find(r => r.name === 'Voltagem')?.value).toBe('220 V');
      expect(rows.every(r => r.source === source)).toBe(true);
    });
    it(`${source}: generates three fact questions for every department, without invented specs`, () => {
      for (const department of DEPARTMENTS) {
        const input = { title: `Produto ${department}`, store: 'Loja real', source, description: '', price: 80, pros: [], cons: [], qa: [] };
        const result = productInsights(input, [], department);
        expect(result.qa).toHaveLength(3);
        expect(result.qa.every(q => q.generated && q.source === source && q.resposta)).toBe(true);
        expect(result.generatedPros).toBe(true);
        expect(result.generatedCons).toBe(true);
      }
    });
  }
  it('extracts inline dimensions and weight from real-style furniture descriptions', () => {
    const rows = presentationSpecs([], 'Características Técnicas Dimensões: 1,76 x 1,05 x 0,34 Diâmetro: 1,05 Altura: 0,34 Peso: 13,1kg', 'lomadee');
    expect(rows.find(r => r.name === 'Peso')?.value).toBe('13,1kg');
  });
  it('extracts footwear evidence without assuming performance', () => {
    const rows = presentationSpecs([], 'Tecnologia de amortecimento EVASENSE. Cabedal em tecido jacquard. Solado de borracha.', 'awin');
    expect(rows.find(r => r.name === 'Cabedal')?.value).toBe('tecido jacquard');
    expect(rows.find(r => r.name === 'Amortecimento')?.value).toBe('EVASENSE');
    expect(rows.find(r => r.name === 'Solado')?.value).toBe('borracha');
  });
  it('extracts PC memory and battery only with explicit units/context', () => {
    const rows = presentationSpecs([], '16 GB de memória RAM. SSD de 512 GB. Bateria de 5000 mAh.', 'awin');
    expect(rows.find(r => r.name === 'Memória RAM')?.value).toBe('16 GB');
    expect(rows.find(r => r.name === 'Armazenamento')?.value).toBe('512 GB');
    expect(rows.find(r => r.name === 'Bateria')?.value).toBe('5000 mAh');
    expect(presentationSpecs([], 'Modelo 1500 com versão 220 e 16 funções.', 'awin')).toEqual([]);
  });
  it('extracts toy age and piece count, and unknown explicitly labelled specifications', () => {
    const rows = presentationSpecs([], 'A partir de 8 anos. Contém 320 peças.\nEncaixe especial: Hexagonal', 'awin');
    expect(rows.find(r => r.name === 'Idade recomendada')?.value).toBe('8 anos');
    expect(rows.find(r => r.name === 'Quantidade de peças')?.value).toBe('320');
    expect(rows.find(r => r.name === 'Encaixe especial')?.value).toBe('Hexagonal');
  });
  it('preserves native pros, cons and answered partner questions', () => {
    const qa = [{ pergunta: 'Serve neste modelo?', resposta: 'Sim, modelo X.', data: '2026-11-24', source: 'mercadolivre' }];
    const result = productInsights({ title: 'Modelo X', store: 'Mercado Livre', source: 'mercadolivre', description: '', price: 10, pros: ['Dado nativo'], cons: ['Ressalva nativa'], qa }, [], 'Produtos');
    expect(result.pros).toEqual(['Dado nativo']);
    expect(result.cons).toEqual(['Ressalva nativa']);
    expect(result.qa[0]?.resposta).toBe('Sim, modelo X.');
    expect(result.qa[0]?.generated).toBe(false);
  });
  it('preserves unanswered native questions while adding evidence answers', () => {
    const qa = [{ pergunta: 'Serve para mim?', data: '2026-11-24', source: 'mercadolivre' }];
    const result = productInsights({ title: 'Produto', store: 'Loja', source: 'mercadolivre', description: '', price: 10, pros: [], cons: [], qa }, [], 'Produtos');
    expect(result.qa[0]?.pergunta).toBe('Serve para mim?');
    expect(result.qa.filter(q => q.generated)).toHaveLength(3);
  });
  it('does not mistake ranhuras for RAM when choosing the main facts', () => {
    const specs = [{ name: 'Quantidade de ranhuras', value: '2', source: 'mercadolivre' }, { name: 'Capacidade da bateria', value: '5000 mAh', source: 'mercadolivre' }];
    const result = productInsights({ title: 'Celular', store: 'Loja', source: 'mercadolivre', description: '', price: 10, pros: [], cons: [], qa: [] }, specs, 'Celulares');
    expect(result.qa[0]?.resposta).toContain('5000 mAh');
  });
  it('answers capacity from actual data and retains an explicit limitation', () => {
    const product = { title: 'Garrafa X', store: 'Stanley', source: 'awin', description: 'Não acompanha tampa extra.', price: 90, pros: [], cons: [], qa: [] };
    const result = productInsights(product, [{ name: 'Capacidade', value: '750 ml', source: 'awin' }], 'Garrafas');
    expect(result.qa[0]?.resposta).toContain('750 ml');
    expect(result.cons).toEqual(['Não acompanha tampa extra.']);
    expect(result.summary).toContain('Não acompanha tampa extra.');
  });
});

describe('price evidence', () => {
  const now = Date.parse('2026-11-27T00:00:00Z');
  const points = [ { date: '2026-11-20', price: 100 }, { date: '2026-11-26', price: 120 } ];
  it('calculates rise from real observations and not the selected full period', () => {
    expect(historyContext(points, 90, 120, now)).toContain('20%');
    expect(historyContext(points, 90, 120, now)).toContain('7 dias');
  });
  it('reports a minimum, stability and lack of data without invented history', () => {
    expect(historyContext(points, 40, 90, now)).toContain('menor valor');
    expect(historyContext(points.map(p => ({ ...p, price: 100 })), 40, 100, now)).toContain('estável');
    expect(historyContext(points.slice(0, 1), 40, 100, now)).toContain('Ainda não');
  });
  it('only claims a partner minimum for multiple exact stores', () => {
    expect(purchaseValue(90, 'A')?.label).toBe('Preço encontrado na A');
    expect(purchaseValue(90, 'A', [{ store: 'A', price: 90 }, { store: 'A', price: 80 }])?.label).toBe('Preço encontrado na A');
    expect(purchaseValue(90, 'A', [{ store: 'A', price: 90 }, { store: 'B', price: 80 }])?.price).toBe(80);
    expect(purchaseValue(null, 'A')).toBeNull();
  });
});

describe('Portuguese breadcrumbs', () => {
  it('maps all audited foreign category aliases, case insensitively', () => {
    for (const [category, label] of Object.entries(FEED_CATEGORY_PT)) expect(productCategoryLabel({ category: category.toUpperCase(), title: 'Produto', categoryName: null })).toBe(label);
  });
  it('maps coffee makers and never displays unknown raw English', () => {
    expect(productCategoryLabel({ category: 'Electric coffee makers', categoryName: 'Casa', title: 'Cafeteira X' })).toBe('Cafeteiras');
    expect(productCategoryLabel({ category: 'Unknown household objects', categoryName: 'Casa', title: 'Produto X' })).toBe('Casa');
  });
  it('keeps product type names tied to the existing taxonomy', () => {
    expect(productCategoryLabel({ category: 'MLB-HEADPHONES', categoryName: 'Eletrônicos', title: 'Fone de ouvido X' })).toBe(TYPE_RULES.find(r => r.name === 'Fones de ouvido')?.name);
  });
});