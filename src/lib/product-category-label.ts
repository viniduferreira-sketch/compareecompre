import { departmentLabel, isDepartment } from './departments';
import { normalizeTaxonomyText, productTypeRule, OTHER_TYPE } from './product-taxonomy';

/** Feed category audit: 723 distinct catalog categories, 27 Nov 2026. Display only, never classification. */
export const FEED_CATEGORY_PT: Readonly<Record<string, string>> = {
  shoes: 'Calçados', 'games hobby': 'Brinquedos e hobbies', 'kids clothing': 'Roupas infantis',
  'home utilities': 'Utilidades domésticas', 'womens clothing': 'Roupas femininas', collectibles: 'Colecionáveis',
  'computers notebooks': 'Computadores e notebooks', medicines: 'Medicamentos', 'fashion accessories': 'Acessórios de moda',
  'mens clothing': 'Roupas masculinas', 'home decor': 'Decoração', 'bags accessories': 'Bolsas e acessórios',
  'parts accessories': 'Peças e acessórios', 'sportswear swimwear': 'Moda esportiva e praia', 'sports leisure': 'Esportes e lazer',
  'heating cooling': 'Aquecimento e climatização', 'decor items': 'Decoração', perfumes: 'Perfumes',
  'health beauty': 'Beleza e Saúde', supplements: 'Suplementos', 'components accessories': 'Componentes e acessórios',
  monitors: 'Monitores', 'renovation construction': 'Reforma e construção', 'electronics technology': 'Eletrônicos',
  'appliance spares': 'Peças de reposição', 'industry production': 'Equipamentos industriais', stereos: 'Aparelhos de som',
  'television accessories': 'Acessórios para televisores', tvs: 'Televisores', televisions: 'Televisores', headphones: 'Fones de ouvido',
  'commerce retail': 'Comércio', 'laundry cleaning': 'Lavanderia e limpeza', hardware: 'Componentes de informática', memory: 'Memórias',
  refrigeration: 'Refrigeração', beverages: 'Bebidas', cultivation: 'Cultivo', 'audio equipment': 'Equipamentos de áudio',
  'camping adventure': 'Camping e aventura', 'health wellbeing': 'Saúde e bem-estar', services: 'Serviços',
  'food beverages': 'Alimentos e bebidas', 'vehicles autoparts': 'Veículos e autopeças',
  'streaming media devices': 'Aparelhos de streaming', 'technology digital': 'Tecnologia digital', software: 'Programas e licenças',
  assembly: 'Montagem', lighting: 'Iluminação', others: 'Produtos', projectors: 'Projetores',
  'computer components': 'Componentes de informática', 'industrial chemicals': 'Produtos químicos industriais',
  laptops: 'Notebooks', gardening: 'Jardinagem', supermarket: 'Supermercado', airfryer: 'Air fryers',
  'home accessories': 'Acessórios para casa', 'amplifiers receivers': 'Amplificadores e receivers', microwaves: 'Micro-ondas',
  'dj equipment': 'Equipamentos para DJ', 'digital signage': 'Painéis digitais', cleaning: 'Limpeza', carpentry: 'Marcenaria',
  irons: 'Ferros de passar', 'input devices': 'Periféricos', 'clothing accessories': 'Acessórios de moda', furniture: 'Móveis',
  'cables parts power supplies': 'Cabos, peças e fontes de alimentação', bike: 'Bicicletas', security: 'Segurança',
  keyboards: 'Teclados', 'tv audio': 'TV e áudio', mixers: 'Mixers', soundbars: 'Barras de som',
  'real estate construction': 'Construção', 'electric coffee makers': 'Cafeteiras', 'coffee makers': 'Cafeteiras',
  'water cooler': 'Coolers e ventoinhas', 'air cooler': 'Coolers e ventoinhas', fan: 'Ventoinhas',
  kids: 'Infantil', unisex: 'Unissex', fitness: 'Equipamentos de exercício', snkrs: 'Tênis',
  books: 'Livros', 'cellphone cases and covers': 'Capas e películas', 'hand fans': 'Leques',
  'electronic switches': 'Interruptores eletrônicos', 'air fryers': 'Air fryers', cellphones: 'Celulares',
  'sport and security whistles': 'Apitos esportivos e de segurança',
  'electronic and electrical contact cleaners': 'Limpa-contatos', 'microneedling cartridges': 'Cartuchos para microagulhamento',
  wristwatches: 'Relógios', notebooks: 'Notebooks', backpacks: 'Mochilas', 'manual massagers': 'Massageadores manuais',
  'microneedle rollers': 'Rolos para microagulhamento', 'laptop stands': 'Suportes para notebook', smartwatches: 'Smartwatches',
  suspenders: 'Suspensórios', catalogs: 'Catálogos', mugs: 'Canecas', 'laptop briefcases': 'Bolsas para notebook',
  'washing machine pressure switches': 'Pressostatos para lavadoras', 'physical movies': 'Filmes em mídia física',
  'electrolytic capacitors': 'Capacitores eletrolíticos', 'electric entrance intercoms': 'Interfones', 'video games': 'Consoles e jogos',
  'stuffed toys': 'Pelúcias', gateways: 'Equipamentos de rede', 'inflatable sofas': 'Sofás infláveis',
  'travel and training bags': 'Bolsas de viagem e treino', 'washing and dryer machine bearings': 'Rolamentos para lavadoras e secadoras',
  'vehicle cellphone and gps mounts': 'Suportes veiculares para celular e GPS', 'decorative pennants and garlands': 'Bandeirolas e guirlandas',
  'smartwatch and watch bands': 'Pulseiras para relógios', balloons: 'Balões', 'camera and cellphone stabilizers': 'Estabilizadores para câmeras e celulares',
  'garden fertilizers': 'Fertilizantes para jardim', 'watch repair tool kits': 'Ferramentas para reparo de relógios', poufs: 'Puffs',
  'wall clocks': 'Relógios de parede', comforters: 'Edredons', 'ram memory modules': 'Memórias RAM',
  'cellphone holders and stands': 'Suportes para celular', 'board and card games': 'Jogos de tabuleiro e cartas',
  'washing machines': 'Máquinas de lavar', 'surveillance cameras': 'Câmeras de segurança', 'washing machine pulleys': 'Polias para lavadoras',
  'facial skin care products': 'Cuidados faciais', 'diaper bags': 'Bolsas maternidade', 'sofas futons and armchairs': 'Sofás, futons e poltronas',
  'washing machine drum spiders': 'Suportes do tambor de lavadoras', microphones: 'Microfones', 'laptop chargers': 'Carregadores para notebook',
};

export function productCategoryLabel(product: { category: string | null; categoryName?: string | null; title: string }) {
  const raw = product.category ?? '';
  const exact = FEED_CATEGORY_PT[normalizeTaxonomyText(raw.replace(/^MLB-/, ''))];
  const rule = productTypeRule({ title: product.title, category: raw, categoryName: product.categoryName });
  if (exact) return exact;
  // Reuse existing taxonomy without writing a different department/type back to the catalog.
  if (rule && rule.name !== OTHER_TYPE) return rule.name;
  return isDepartment(product.categoryName) ? departmentLabel(product.categoryName) : 'Produtos';
}

export function productEditorialDepartment(product: { category: string | null; categoryName?: string | null; title: string }) {
  return isDepartment(product.categoryName) ? product.categoryName : productTypeRule({ title: product.title, category: product.category })?.department ?? null;
}