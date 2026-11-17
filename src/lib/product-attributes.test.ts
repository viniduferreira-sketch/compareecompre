import { describe, expect, it } from 'vitest';
import { attributeFields, groupUnion, normalizeSize, parseAttributeParam, sortAttributeValues, typeAttributeKeys } from './product-attributes';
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
