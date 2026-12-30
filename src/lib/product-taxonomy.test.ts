import { describe, expect, it } from 'vitest';
import { classifyProduct } from './product-taxonomy';

const c = (title: string, extra: Record<string, string> = {}) => classifyProduct({ title, ...extra });

describe('departments and types', () => {
  it('motorcycle and car parts go to Automotivo, never Esportes', () => {
    expect(c('Kit Relação CG 160 Titan', { categoryName: 'Esportes' }).department).toBe('Automotivo');
    expect(c('Capacete LS2 FF353 Rapid', { categoryName: 'Esportes' }).department).toBe('Automotivo');
  });
  it('books and stationery go to Livros e Papelaria, never Games', () => {
    expect(c('Livro O Pequeno Príncipe', { categoryName: 'Games' }).department).toBe('Livros e Papelaria');
    expect(c('Caderno Universitário 10 Matérias').department).toBe('Livros e Papelaria');
  });
  it('toys go to Brinquedos', () => { expect(c('LEGO Technic Carro Esportivo 42161', { categoryName: 'Games' })).toEqual({ department: 'Brinquedos', type: 'Blocos de montar' }); });
  it('tools go to Ferramentas e Construção', () => { expect(c('Furadeira de Impacto 650W Bosch').department).toBe('Ferramentas e Construção'); });
  it('food and drinks go to Alimentos e Bebidas', () => {
    expect(c('Vinho Tinto Chileno Cabernet 750ml')).toEqual({ department: 'Alimentos e Bebidas', type: 'Bebidas' });
    expect(c('Azeite Extra Virgem 500ml').department).toBe('Alimentos e Bebidas');
  });
  it('supplements go to Beleza (Saúde merged into Beleza)', () => { expect(c('Whey Protein Concentrado 900g')).toEqual({ department: 'Beleza', type: 'Suplementos' }); });
  it('console covers are game accessories and an English model name is not a book', () => {
    expect(c('Tampas do Console PlayStation 5 Sony, Emerald Green')).toEqual({ department: 'Games', type: 'Acessórios para games' });
    expect(c('Book 1', { store: 'Nike BR', product_type: 'Tênis' }).department).toBe('Moda');
  });
  it('the existing departments keep their products', () => {
    expect(c('Tênis Nike Revolution 7 Masculino', { categoryName: 'Moda' })).toEqual({ department: 'Moda', type: 'Tênis' });
    expect(c('Smart TV LG 50" 4K NanoCell', { categoryName: 'Eletrônicos' })).toEqual({ department: 'Eletrônicos', type: 'Televisores' });
  });
  it('TV parts go to Eletrônicos > Peças e reparos; appliance parts stay in Casa', () => {
    expect(c('Kit régua de LED TV LG 43UK6520PSA - AGM76931301', { categoryName: 'Casa', category: 'Peças de reposição' })).toEqual({ department: 'Eletrônicos', type: 'Peças e reparos' });
    expect(c('Placa Principal TV LG 65UP7750PSB EBU66369013', { categoryName: 'Casa', category: 'Peças de reposição' })).toEqual({ department: 'Eletrônicos', type: 'Peças e reparos' });
    expect(c('Placa Principal Condensadora Ar Condicionado LG ATUW18GPLP0', { categoryName: 'Casa', category: 'Peças de reposição' })).toEqual({ department: 'Casa', type: 'Peças de reposição' });
  });
  it('board, memory and card games go to Brinquedos, never Games', () => {
    expect(c('Jogo da Memória Dinossauros - Brincadeira de Criança', { categoryName: 'Games', category: 'games hobby' })).toEqual({ department: 'Brinquedos', type: 'Jogos de tabuleiro e quebra-cabeças' });
    expect(c('Jogo Jenga - Hasbro', { categoryName: 'Games', category: 'games hobby' }).department).toBe('Brinquedos');
    expect(c('Jogo de Cartas Uno Infantil', { categoryName: 'Games' }).department).toBe('Brinquedos');
    expect(c('Jogo Super Mario Party Jamboree', { categoryName: 'Games', merchant_category: 'Games > Nintendo > Jogos Nintendo' })).toEqual({ department: 'Games', type: 'Jogos' });
  });
  it('jogo americano and porta-guardanapo are table items in Casa', () => {
    expect(c('Jogo Americano Retangular Rami 2 peças Bege')).toEqual({ department: 'Casa', type: 'Cama, mesa e banho' });
    expect(c('Porta Guardanapos em Bambu Coza Brisa').department).toBe('Casa');
  });
  it('joysticks are not Automotivo and toy motorbikes are Brinquedos', () => {
    expect(c('Kit Completo Thrustmaster T.16000M FCS Hotas + Manete de Potência TWCS, PC').department).toBe('Games');
    expect(c('Mini Moto Lambreta Montessoriana Infantil Andador Madeira Equilíbrio').department).toBe('Brinquedos');
    expect(c('Carro Controle Remoto 7 Funções Aston Martin 1:20 - Candide').department).toBe('Brinquedos');
  });
  it('a part named before the appliance it fits is a replacement part', () => {
    expect(c('Prateleira de Vidro Refrigerador LG GNB452PFFQ AHT75336110')).toEqual({ department: 'Casa', type: 'Peças de reposição' });
    expect(c('Lâmina de Mistura para Immersion Blender', { store: 'NutriBullet' }).type).toBe('Peças de reposição');
  });
  it('toy stores list toys in Brinquedos, motorcycle shops list gear in Automotivo', () => {
    expect(c('Mini Veículo Pull Back Lanterna Verde - Candide', { store: 'Toymania', category: 'games hobby' }).department).toBe('Brinquedos');
    expect(c('Cão Robô Interativo Smart Pet', { store: 'Candide', category: 'games hobby' }).department).toBe('Brinquedos');
    expect(c('Capacete Original Norisk FF302 Soul 2 Factor', { store: 'Moto BR' }).department).toBe('Automotivo');
    expect(c('Pneu Moto Michelin Aro 17 Road Classic 150/70R17', { store: 'Moto BR' }).department).toBe('Automotivo');
  });
  it('a game title followed by its platform is a game, not a console', () => {
    expect(c('Gris PlayStation 5 (Físico)')).toEqual({ department: 'Games', type: 'Jogos' });
    expect(c('Console PlayStation 5 Slim Digital')).toEqual({ department: 'Games', type: 'Consoles' });
  });
  it('pet water fountains are Pets and air curtains are Ventiladores, not Geladeiras or Ar-condicionado', () => {
    expect(c('Bebedouro Automático Pet Sensor Presença Kala')).toEqual({ department: 'Casa', type: 'Pets' });
    expect(c('Bebedouro de Bancada Frisbel RA010 10 Litros 220V').type).toBe('Geladeiras e freezers');
    expect(c('Cortina de Ar Vix One 120cm Preta – 220 Volts')).toEqual({ department: 'Casa', type: 'Ventiladores' });
  });
  it('audit 2: names that say what the product is win over brand, subject or the device it fits', () => {
    expect(c('LEGO® Marvel - Chaveiro do Hulk', { store: 'LEGO BR' })).toEqual({ department: 'Moda', type: 'Acessórios de moda' });
    expect(c('Kit reposição para Robô Aspirador KABUM! smart 500/700 - 4 Filtros HEPA').type).toBe('Peças de reposição');
    expect(c('Canopla Para Ventilador de Teto Branco').type).toBe('Peças de reposição');
    expect(c('Lavadora de Peças LPL-120 220V Lynus').type).toBe('Ferramentas');
    expect(c('Hot Wheels Brick Shop Speed 94 Audi Avant RS2 - Mattel').type).toBe('Blocos de montar');
    expect(c('Futebol universitário 25 - Playstation 5')).toEqual({ department: 'Games', type: 'Jogos' });
    expect(c('Pedais Logitech G PRO WHEEL para PS5, PS4, Xbox Series X|S').type).toBe('Controles e volantes');
    expect(c('Controlador DJ Pioneer DJ DDJ-FLX2, 2 Canais').type).not.toBe('Controles e volantes');
  });
});

describe('network equipment split', () => {
  const type = (title: string) => c(title, { categoryName: 'Eletrônicos' }).type;
  it('routers, repeaters, access points and mesh kits are Roteadores Wi-Fi', () => {
    expect(type('Roteador Wireless TP-Link Archer AX1500, Gigabit, Wi-Fi 6')).toBe('Roteadores Wi-Fi');
    expect(type('Repetidor Wifi Mercusys AC1200, Indicador LED')).toBe('Roteadores Wi-Fi');
    expect(type('Access Point TP-Link Omada EAP225, Wi-Fi 5')).toBe('Roteadores Wi-Fi');
    expect(type('Kit Starlink Mini X, Antena + Roteador, Internet via Satélite, Wi-Fi 5')).toBe('Roteadores Wi-Fi');
  });
  it('cables, switches, adapters and wired-only routers are Cabos, switches e adaptadores', () => {
    expect(type('Switch 8 Portas TP-link 10/100/1000 Gigabit - TL-SG108')).toBe('Cabos, switches e adaptadores');
    expect(type('Cabo de Rede CAT.6 Furukawa SOHOPLUS, 305 Metros')).toBe('Cabos, switches e adaptadores');
    expect(type('Adaptador Wireless TP-Link USB AC600 Archer T2U Nano')).toBe('Cabos, switches e adaptadores');
    expect(type('Roteador Mikrotik Routerboard E50UG HEX, 5 portas Ethernet 10/100/1000 Mbps')).toBe('Cabos, switches e adaptadores');
  });
  it('a shoe named Mesh is not a router', () => {
    expect(c('Nike Ava X Mesh', { merchant_category: 'Masculino > Calçados > Tênis' }).type).toBe('Tênis');
  });
});

describe('keyboard switches', () => {
  it('a kit of keyboard switches is a keyboard item, not network gear', () => {
    expect(c('Kit de Switches Ktt, Rose Silver, 35 Peças', { category: 'technology digital' }).type).toBe('Teclados');
  });
});

describe('stores with a narrow assortment', () => {
  it('a perfume line called Romance at a beauty store is not a book', () => {
    expect(c('Combo Floratta Romance de Verão Desodorante Colônia 75ml (2 itens)', { store: 'oBoticario BR', product_type: 'Perfumaria > Kits para Presente' })).toEqual({ department: 'Beleza', type: 'Desodorantes' });
    expect(c('Floratta Romance de Verão Desodorante Colônia 75ml').department).toBe('Beleza');
  });
  it('a makeup pencil at a fashion store is makeup, not stationery', () => {
    expect(c('caneta delineadora fran by franciny ehlke pullpen preta', { store: 'C&A BR' })).toEqual({ department: 'Beleza', type: 'Maquiagem' });
    expect(c('minissaia feminina xadrez texturizada marrom', { store: 'C&A BR' })).toEqual({ department: 'Moda', type: 'Vestidos e saias' });
  });
  it('a tool shop keeps tool sets and unknown items in Ferramentas e Construção', () => {
    expect(c('Conjunto com 10 Brocas Universal 43 x 155mm LENOX-TB40019', { store: 'Loja do Mecanico BR' })).toEqual({ department: 'Ferramentas e Construção', type: 'Ferramentas' });
    expect(c('Rodizio para Andaimes com Roda de Poliuretano 150mm SCHIOPPA', { store: 'Loja do Mecanico BR', categoryName: 'Casa' })).toEqual({ department: 'Ferramentas e Construção', type: 'Outros' });
  });
  it('everything in a pet-shop category is a pet product', () => {
    expect(c('Brinquedo Pelúcia Elefante com Argola Flicks', { store: 'Cobasi BR', product_type: 'Cachorro > Brinquedos' })).toEqual({ department: 'Casa', type: 'Pets' });
    expect(c('Shampoo Tira Odor Vet+20 Herbal - 500ml', { store: 'Cobasi BR', product_type: 'Cachorro > Higiene e Limpeza' })).toEqual({ department: 'Casa', type: 'Pets' });
  });
  it('home decoration pendants at a furniture store are not jewellery', () => {
    expect(c('KIT COM 2 PINGENTES BOLA SHINE 10 CM CELEBRATION', { store: 'Tok & Stok BR' }).department).toBe('Casa');
  });
  it('a store without a profile is classified as before', () => {
    expect(c('Livro O Poder Do Agora Coleção De Leitura Premium', { store: 'Carrefour BR' })).toEqual({ department: 'Livros e Papelaria', type: 'Livros' });
    expect(c('Kit 2 Pneus Westlake Aro 14 175/75R14', { store: 'Carrefour BR' }).department).toBe('Automotivo');
  });
  it('frozen food sold for the air fryer is food, the appliance stays an appliance', () => {
    expect(c('Lasanha À Bolonhesa Congelada Air Fryer Seara Caixa 300G', { store: 'Carrefour BR' })).toEqual({ department: 'Alimentos e Bebidas', type: 'Alimentos' });
    expect(c('Fritadeira Air Fryer Mondial 4L', { store: 'Carrefour BR' }).type).toBe('Air fryers');
  });
});
