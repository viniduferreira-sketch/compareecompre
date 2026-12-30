import { describe, expect, it } from 'vitest';
import { attributeFields, isKit, groupUnion, normalizeSize, parseAttributeParam, sortAttributeValues, typeAttributeKeys } from './product-attributes';
import { attributeFacets } from './listing-search.queries';
import { activeFilterCount, applyListingChange, clearListingFilters, hasListingFilters, typeHead } from './listing-search';
import { categorySearch, type CategorySearch } from './category-pages';

const read = (department: string, type: string, title: string, extra: Record<string, unknown> = {}) => attributeFields({ title, ...extra }, department, type);

describe('attribute extraction (rules)', () => {
  it('normalizes BTUs, voltage, inverter and type for air conditioners', () => {
    const f = read('Casa', 'Ar-condicionado', 'Ar Condicionado Split Philco Inverter 12.000 BTUs Frio - 220 Volts');
    expect(f).toMatchObject({ attr_btus: '12.000 BTUs', attr_voltagem: '220V', attr_inverter: 'Sim', attr_tipo_ar: 'Split', attr_ciclo: 'Só frio' });
    expect(read('Casa', 'Air fryers', 'Air Fryer Mondial 4L Bivolt')['attr_voltagem']).toBe('Bivolt');
  });
  it('reads phone storage without confusing it with RAM', () => {
    expect(read('Celulares', 'Celulares', 'Celular Motorola Moto G04s 128GB 4GB RAM 5G')).toMatchObject({ attr_armazenamento: '128 GB', attr_ram: '4 GB', attr_5g: 'Sim' });
  });
  it('reads TV inches as "55 pol"', () => {
    expect(read('Eletrônicos', 'Televisores', 'Smart TV LG 55" 4K OLED webOS')['attr_tela_tv']).toBe('55 pol');
  });
  it('never writes a placeholder when the value is not in the title', () => {
    const f = read('Casa', 'Ar-condicionado', 'Duto flexível LG');
    expect(f['attr_btus']).toBeNull();
    expect(f['attr_present']).toEqual([]);
  });
  it('size filters use the variant sizes of the whole store group', () => {
    expect(normalizeSize('TAMANHO ÚNICO')).toBe('Único');
    expect(groupUnion([['42'], ['38'], ['G'], ['P']])).toEqual(['P', 'G', '38', '42']);
  });
  it('sorts numeric values in natural order', () => {
    expect(sortAttributeValues('attr_capacidade_gb', [{ value: '1 TB', count: 9 }, { value: '256 GB', count: 1 }, { value: '64 GB', count: 5 }]).map(v => v.value)).toEqual(['64 GB', '256 GB', '1 TB']);
  });
});

describe('attribute filters in listings', () => {
  const coverage = (present: number, total: number, values: Record<string, number>) => ({ nbHits: total, facets: { attr_btus: values, attr_present: { attr_btus: present } } });
  it('shows an attribute only when at least 50% of the type has a value', () => {
    expect(attributeFacets(['attr_btus'], coverage(50, 100, { '9.000 BTUs': 30, '12.000 BTUs': 20 }), () => ({ '9.000 BTUs': 30, '12.000 BTUs': 20 }))).toHaveLength(1);
    expect(attributeFacets(['attr_btus'], coverage(49, 100, { '9.000 BTUs': 30, '12.000 BTUs': 19 }), () => ({ '9.000 BTUs': 30, '12.000 BTUs': 19 }))).toHaveLength(0);
  });
  it('hides an attribute with a single option', () => {
    expect(attributeFacets(['attr_btus'], coverage(90, 100, { '9.000 BTUs': 90 }), () => ({ '9.000 BTUs': 90 }))).toHaveLength(0);
  });
  it('ticks are multiple choice and changing the type clears them', () => {
    let s = applyListingChange<CategorySearch>({ pagina: 3 }, { kind: 'attribute', key: 'attr_btus', value: '9.000 BTUs' });
    s = applyListingChange(s, { kind: 'attribute', key: 'attr_btus', value: '12.000 BTUs' });
    expect(s.atributos).toBe('btus.9-000-btus,btus.12-000-btus');
    expect(parseAttributeParam(s.atributos, typeAttributeKeys('Casa', 'Ar-condicionado'))).toEqual({ attr_btus: ['9-000-btus', '12-000-btus'] });
    expect(activeFilterCount(s)).toBe(2);
    expect(applyListingChange(s, { kind: 'type', ref: { department: 'Casa', type: 'Air fryers' } }, 'Casa').atributos).toBeUndefined();
    expect(clearListingFilters(s).atributos).toBeUndefined();
  });
  it('attribute combinations are noindex with the canonical of the type page', () => {
    const search = categorySearch({ atributos: 'btus.9-000-btus' });
    const head = typeHead({ department: 'Casa', type: 'Ar-condicionado', page: 1, filtered: hasListingFilters(search) });
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(head.links[0]?.href).toBe('https://compareecompre.com/categoria/casa/ar-condicionado');
  });
});

describe('group attributes', () => {
  it('a value found on any variant is filterable on every variant of the store group', async () => {
    const { mergeGroupAttributes } = await import('./product-attributes');
    const keys = typeAttributeKeys('Moda', 'Tênis');
    const a = attributeFields({ objectID: 'a', group_key: 'awin|1|x', title: 'Tênis Nike Pegasus', audience: 'Masculino', size: '40' }, 'Moda', 'Tênis');
    const b = attributeFields({ objectID: 'b', group_key: 'awin|1|x', title: 'Tênis Nike Pegasus', audience: 'Unissex', size: '38' }, 'Moda', 'Tênis');
    expect(a['attr_group_pending']).toBe(true);
    const [ma] = mergeGroupAttributes([{ group: 'awin|1|x', keys, fields: a }, { group: 'awin|1|x', keys, fields: b }]);
    expect(ma?.['attr_tamanho']).toEqual(['38', '40']);
    expect(ma?.['attr_genero']).toEqual(['Masculino', 'Unissex']);
    expect(attributeFields({ objectID: 'c', group_key: 'single:c', title: 'Tênis' }, 'Moda', 'Tênis')['attr_group_pending']).toBeUndefined();
  });
});

describe('round 3', () => {
  it('reads RAM, Wi-Fi, Frost Free and air-conditioner kind from technical sheets and descriptions', () => {
    expect(attributeFields({ title: 'iPhone 17e 512GB Preto', spec_attributes: [{ name: 'Memória RAM', value: '8 GB' }] }, 'Celulares', 'Celulares')['attr_ram']).toBe('8 GB');
    expect(attributeFields({ title: 'Roteador TP-Link Archer', description: 'Suporta Wi-Fi 6 com velocidade AX1500' }, 'Eletrônicos', 'Roteadores Wi-Fi')['attr_wifi']).toBe('Wi-Fi 6');
    expect(attributeFields({ title: 'Cervejeira Refribras 400 Litros', description: 'o sistema frost-free assegura operacao livre de gelo' }, 'Casa', 'Geladeiras e freezers')['attr_frost_free']).toBe('Sim');
    expect(attributeFields({ title: 'Ar-Condicionado LG Dual Inverter 24.000 BTU Frio 220V', description: 'O Ar-Condicionado Split LG Dual Inverter' }, 'Casa', 'Ar-condicionado')['attr_tipo_ar']).toBe('Split');
  });
  it('kits of two or more items carry no single measure, other filters stay', () => {
    expect(isKit('Kit 2 TVs LG 50"')).toBe(true);
    expect(isKit('2 Ar-condicionados Split 9000 BTUs')).toBe(true);
    expect(isKit('Samsung Smart Tv 55 4k U8000h + Samsung Smart Tv 32 Hd.')).toBe(true);
    expect(isKit('Memória Kingston Fury 16GB (2x8GB) DDR4')).toBe(false);
    expect(isKit('Placa de Vídeo MSI RTX 5060 Ti 8G SHADOW 2X OC PLUS')).toBe(false);
    expect(isKit('Air fryer Cadence Super Light Fryer + de 3.8L preto')).toBe(false);
    const tv = attributeFields({ title: 'Samsung Smart Tv 55 4k U8000h + Samsung Smart Tv 32 Hd.' }, 'Eletrônicos', 'Televisores');
    expect(tv['attr_kit']).toBe(true);
    expect(tv['attr_tela_tv']).toBeNull();
    expect(tv['attr_resolucao_tv']).toBe('4K');
  });
  it('shoe sizes ascend numerically with letter sizes under Outros; gender overlap adds the note', () => {
    const coverage = { nbHits: 10, facets: { attr_present: { attr_tamanho: 10, attr_genero: 10 }, attr_tamanho: { '40': 5, '38': 4, 'G': 1, '41,5': 2 }, attr_genero: { Masculino: 8, Feminino: 6 } } };
    const facets = attributeFacets(['attr_tamanho', 'attr_genero'], coverage, key => (coverage.facets as Record<string, Record<string, number>>)[key], { numericSizes: true });
    expect(facets[0]?.values.map(v => v.value)).toEqual(['38', '40', '41,5']);
    expect(facets[0]?.others?.map(v => v.value)).toEqual(['G']);
    expect(facets[1]?.note).toBe('Um produto com variantes para mais de um público aparece em cada um');
  });
});

describe('"Somente" checkboxes', () => {
  const read = (department: string, type: string, title: string) => attributeFields({ title }, department, type);
  it('5G is Sim only when written; 4G or no mention never becomes Não', () => {
    expect(read('Celulares', 'Celulares', 'Smartphone Samsung Galaxy A16 5G 128GB')['attr_5g']).toBe('Sim');
    expect(read('Celulares', 'Celulares', 'Smartphone Samsung Galaxy A06 4G 128GB')['attr_5g']).toBeNull();
    expect(read('Celulares', 'Celulares', 'Apple iPhone 16 128GB Preto')['attr_5g']).toBeNull();
  });
  const facets = (key: 'attr_5g' | 'attr_frost_free', yes: number, total: number) =>
    attributeFacets([key], { nbHits: total, facets: { [key]: { Sim: yes }, attr_present: { [key]: yes } } }, () => ({ Sim: yes }));
  it('5G and frost free appear as one checkbox, even below 50% coverage', () => {
    expect(facets('attr_5g', 20, 100)).toEqual([{ key: 'attr_5g', label: '5G', values: [{ value: 'Sim', count: 20 }], only: 'Somente 5G' }]);
    expect(facets('attr_frost_free', 30, 100)[0]?.only).toBe('Somente frost free');
  });
  it('the checkbox is hidden when no product or every product has the value', () => {
    expect(facets('attr_5g', 0, 100)).toHaveLength(0);
    expect(facets('attr_frost_free', 100, 100)).toHaveLength(0);
  });
});
