import { describe, expect, it } from 'vitest';
import { compareBlockReason, compareRows, compareTypeOf, comparableSelection, differentValues, lowestPriceIds, manufacturerCodes, parseCompareIds, sameModel, type CompareIdentity } from './compare-products';

const identity = (id: string, title: string): CompareIdentity => ({ id, title, type: compareTypeOf(title), codes: manufacturerCodes(title) });
const values = (type: Parameters<typeof compareRows>[0], title: string, description = '') => Object.fromEntries(compareRows(type, [{ title, description }]).map(r => [r.label, r.values[0]]));

describe('comparator types', () => {
  it('accepts phones, TVs, notebooks and the listed appliances', () => {
    expect(compareTypeOf('iPhone 16 Apple 128GB, Câmera Dupla de 48MP, Tela 6.1", Branco')).toBe('celulares');
    expect(compareTypeOf('Celular Realme 16 Pro Plus 5g 12gb 512gb')).toBe('celulares');
    expect(compareTypeOf('Samsung Galaxy S25 ultra')).toBe('celulares');
    expect(compareTypeOf('Smart TV LG NANO UHD AI 4K NU850 50 polegadas 2026 - 50NU850BPSA | LG BR')).toBe('tvs');
    expect(compareTypeOf('Notebook Acer Aspire 5 A515-45-R2A3, AMD Ryzen 5 5500U, 8GB RAM, SSD 512GB')).toBe('notebooks');
    expect(compareTypeOf('Ar Condicionado Split Hi Wall Inverter TCL Elite GV 12000 BTU/h Frio TAC-12CSGV-INV – 220 Volts')).toBe('ar-condicionado');
    expect(compareTypeOf('Geladeira LG Frost Free Inverter 502L Multidoor Inox Look - 220V - GC-B48FPLA2')).toBe('geladeiras');
    expect(compareTypeOf('Lavadora de Roupas Brastemp 12Kg com Ciclo Tira Manchas BWK12A9 – 220 Volts')).toBe('lavadoras');
    expect(compareTypeOf('Micro-ondas NeoChef LG 30L Preto Limpa Fácil - 220V - MS3032DCA')).toBe('micro-ondas');
    expect(compareTypeOf('Air Fryer Britânia BFR30 3 Litros Preto 127V')).toBe('air-fryers');
    expect(compareTypeOf('LG Micro-ondas NeoChef 30L Preto Limpa Fácil - 220V - MS3032DCA')).toBe('micro-ondas');
    expect(compareTypeOf('LG Geladeira Frost Free Inverter 502L Multidoor Inox Look - 127V - GC-B48FPLA1')).toBe('geladeiras');
  });
  it('rejects pressure washers, parts and accessories', () => {
    expect(compareTypeOf('Lavadora de Alta Pressão WAP Premier 2600 2000 PSI – 127 Volts')).toBeNull();
    expect(compareTypeOf('Placa Módulo de Potência Geladeira Brastemp BRM44A 127V')).toBeNull();
    expect(compareTypeOf('Capa para iPhone 16')).toBeNull();
    expect(compareTypeOf('Suporte de parede para TV 32 a 75')).toBeNull();
    expect(compareTypeOf('Tênis Nike Revolution')).toBeNull();
    expect(compareTypeOf('Samsung Capa para Galaxy S24')).toBeNull();
  });
});

describe('comparator selection', () => {
  const tv = identity('tv', 'Smart TV LG UHD AI 4K UA85 de 50 polegadas 2025 - 50UA8550PSA');
  it('allows only products of the same type, at most three', () => {
    expect(compareBlockReason([tv], identity('phone', 'Smartphone Samsung Galaxy S23 256gb'))).toBe('type');
    const tvs = [tv, identity('b', 'Smart TV Philips 65 65pug7019'), identity('c', 'Smart TV AOC 43S5305 LED 43"')];
    expect(compareBlockReason(tvs, identity('d', 'Smart Tv 50 Philco Ptv50g7pr2csb'))).toBe('full');
    expect(compareBlockReason([tv], identity('b', 'Smart TV Philips 65 65pug7019'))).toBeNull();
  });
  it('does not compare the same model in another voltage', () => {
    const g127 = identity('a', 'Geladeira LG Frost Free Inverter 502L Multidoor Inox Look - 127V - GC-B48FPLA1');
    const g220 = identity('b', 'Geladeira LG Frost Free Inverter 502L Multidoor Inox Look - 220V - GC-B48FPLA2');
    expect(compareBlockReason([g127], g220)).toBe('model');
    expect(sameModel(identity('a', 'Micro-ondas NeoChef LG 30L Preto Limpa Fácil - 127V - MS3032DC'), identity('b', 'Micro-ondas NeoChef LG 30L Preto Limpa Fácil - 220V - MS3032DCA'))).toBe(true);
    expect(sameModel(identity('a', 'Air Fryer Grill e Barbecue Brinox Ceramic Life 10 Litros 8 Funções 1550 W - 127V'), identity('b', 'Air Fryer Grill e Barbecue Brinox Ceramic Life 10 Litros 1550W 8 Funções - 220V'))).toBe(true);
    expect(sameModel({ ...identity('a', 'Lavadora X'), codes: ['BWK12A9'] }, { ...identity('b', 'Lavadora Y'), codes: ['BWK12A9'] })).toBe(true);
  });
  it('keeps different models and models with the same voltage', () => {
    expect(sameModel(identity('a', 'Micro-ondas LG 30 litros Prata (MS3043BRA) - 220V'), identity('b', 'Micro-ondas NeoChef LG 30L Preto - 220V - MS3032DCA'))).toBe(false);
    expect(sameModel(identity('a', 'Geladeira LG Inverter 590L French Door Bivolt - GC-B18MBLRC'), identity('b', 'Geladeira LG Inverter 418L Duplex Bivolt - GB-B412PFSF'))).toBe(false);
  });
  it('cleans a shared link: first type wins, other types and repeated models are dropped', () => {
    const { kept, skipped } = comparableSelection([tv, identity('p', 'Smartphone Samsung Galaxy S23 256gb'), identity('t2', 'Smart TV Philips 65 65pug7019')]);
    expect(kept.map(k => k.id)).toEqual(['tv', 't2']);
    expect(skipped.map(s => s.reason)).toEqual(['type']);
    expect(parseCompareIds('a1b,a1b,x y,c2d,e3f,g4h')).toEqual(['a1b', 'c2d', 'e3f']);
  });
});

describe('comparator characteristics', () => {
  it('reads phone characteristics from the title only when written', () => {
    expect(values('celulares', 'Celular Realme 16 Pro Plus 5g 12gb 512gb')).toEqual({ Tela: null, Armazenamento: '512GB', 'Memória RAM': null, Processador: null, 'Câmera': null, Bateria: null, '5G': 'Sim' });
    expect(values('celulares', 'Smartphone Motorola Moto G85 5G 256GB 8GB RAM Tela 6,67" 5000mAh Snapdragon 6s Gen 3 Câmera Dupla 50MP')).toMatchObject({ Tela: '6,67"', Armazenamento: '256GB', 'Memória RAM': '8GB', Processador: 'Snapdragon 6S Gen 3', Bateria: '5000 mAh', 'Câmera': 'Dupla, 50 MP' });
    expect(values('celulares', 'Celular Xiaomi 15t Pro 12+512 Gold')).toMatchObject({ Armazenamento: '512GB', 'Memória RAM': '12GB' });
  });
  it('ignores older chips cited in the description', () => {
    expect(values('celulares', 'iPhone 16 Apple 128GB, Câmera Dupla de 48MP, Tela 6.1", Branco', 'Apresentamos o A18, um chip feito sob medida para o iPhone 16. Ele está duas gerações à frente do A16 Bionic do iPhone 15.')['Processador']).toBe('A18');
    expect(values('celulares', 'iPhone 15 Apple 128GB', 'Mais rápido que o A15 Bionic do iPhone 14.')['Processador']).toBeNull();
  });
  it('reads notebook characteristics', () => {
    expect(values('notebooks', 'Notebook Acer Aspire 5 A515-45-R2A3, AMD Ryzen 5 5500U, 8GB RAM, SSD 512GB, Tela 15.6" Full HD, Windows 11')).toMatchObject({ Tela: '15,6"', Armazenamento: '512GB', 'Memória RAM': '8GB', Processador: 'AMD Ryzen 5 5500U', '5G': null });
    expect(values('notebooks', 'Notebook Gamer Acer Predator Helios, Intel Core Ultra 9 275HX, 32GB RAM, SSD 1TB, RTX 5070, 16 FHD+')).toMatchObject({ Tela: '16"', Armazenamento: '1TB', Processador: 'Intel Core Ultra 9 275HX' });
  });
  it('reads TV characteristics, using the description when the title lacks them', () => {
    expect(values('tvs', 'Smart TV LG NANO UHD AI 4K NU850 50 polegadas 2026 - 50NU850BPSA', 'Sistema webOS com ThinQ AI.')).toEqual({ Tamanho: '50 polegadas', 'Resolução': '4K', 'Tipo de painel': 'Nano', Sistema: 'webOS' });
    expect(values('tvs', 'Smart TV Cce Led 32 HD Android Tv')).toEqual({ Tamanho: '32 polegadas', 'Resolução': 'HD', 'Tipo de painel': 'LED', Sistema: 'Android TV' });
    expect(values('tvs', 'Smart TV Philips 65 65pug7019')).toEqual({ Tamanho: null, 'Resolução': null, 'Tipo de painel': null, Sistema: null });
  });
  it('reads appliance characteristics', () => {
    expect(values('ar-condicionado', 'Ar Condicionado Split Inverter 24.000 Btus LG Quente e Frio Artcool S3-W24K2R7A - 220 Volts')).toEqual({ 'Potência': null, 'BTU/h': '24.000 BTU/h', 'Tensão': '220V', Tipo: 'Inverter, Split', 'Selo de eficiência': null });
    expect(values('geladeiras', 'Geladeira LG Inverter 590L French Door com Door Cooling Bivolt Inox - GC-B18MBLRC', 'Classificação energética A.')).toEqual({ Capacidade: '590 L', 'Potência': null, 'Tensão': 'Bivolt', Tipo: 'Inverter, French Door', 'Selo de eficiência': 'Classe A' });
    expect(values('lavadoras', 'Lavadora de Roupas Brastemp 16Kg com Ciclo Tira Manchas BWF16AB - 127 Volts')).toMatchObject({ Capacidade: '16 kg', 'Tensão': '127V' });
    expect(values('air-fryers', 'Air Fryer Grill e Barbecue Brinox Ceramic Life 10 Litros 8 Funções 1550 W - 127V')).toMatchObject({ Capacidade: '10 L', 'Potência': '1.550 W', 'Tensão': '127V' });
    expect(values('geladeiras', 'Geladeira Brastemp 375L', 'eficiencia energetica e economia')['Selo de eficiência']).toBeNull();
  });
  it('marks rows with different values and the lowest price', () => {
    expect(differentValues(['4K', '4k', null])).toBe(false);
    expect(differentValues(['4K', 'Full HD'])).toBe(true);
    expect(lowestPriceIds([{ id: 'a', price: 2429 }, { id: 'b', price: 2200 }, { id: 'c', price: null }])).toEqual(['b']);
  });
});
