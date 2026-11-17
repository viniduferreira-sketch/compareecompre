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
});
