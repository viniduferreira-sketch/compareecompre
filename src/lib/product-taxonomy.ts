import { decodeHTML } from 'entities';
import { DEPARTMENTS, isDepartment, type Department } from './departments';
type SiteCategory = Department;

/**
 * Site taxonomy: every listed product gets one department (a site category) and one product type.
 * Types reuse the names of the shared product classifier (store filters, alternatives) and add the
 * remaining kinds of product found in partner feeds. Rules are generic for every department.
 */
export const OTHER_TYPE = 'Outros';
type Text = string | null | undefined;
export type ProductTaxonomyInput = {
  title?: Text; grouped_title?: Text; categoryName?: Text;
  merchant_category?: Text; category?: Text; product_type?: Text;
  category_path?: Text; category_name?: Text; merchant_category_path?: Text;
  store?: Text; merchant_name?: Text;
};
type Rule = { name: string; department: SiteCategory; also: readonly SiteCategory[]; pattern: RegExp };

const MODA_ESPORTES: SiteCategory[] = ['Moda', 'Esportes'];
const TECH: SiteCategory[] = ['Eletrônicos', 'Celulares', 'Games'];
const HOME_TECH: SiteCategory[] = ['Casa', 'Eletrônicos'];
const r = (name: string, department: SiteCategory, source: string, also: readonly SiteCategory[] = []): Rule =>
  ({ name, department, also, pattern: new RegExp(`\\b(?:${source})\\b`) });

// Patterns run on lowercase text without accents or punctuation. When several types match a title,
// the one written first wins (titles start with the product noun); on a tie, the longer phrase wins.
export const TYPE_RULES: readonly Rule[] = [
  // Moda
  r('Tênis', 'Moda', 'tenis|sneakers?|running shoes?|trainers?|sapatenis', MODA_ESPORTES),
  r('Chuteiras', 'Moda', 'chuteiras?|football boots?', MODA_ESPORTES),
  r('Sapatos', 'Moda', 'sapatos?|sapatilhas?|mocassins?|mocassim|scarpins?|oxfords?|calcados?|loafers?|mules?|slip ons?|alpargatas?|espadrilles?|botinas?', MODA_ESPORTES),
  r('Botas', 'Moda', 'botas?|coturnos?|galochas?', MODA_ESPORTES),
  r('Chinelos e sandálias', 'Moda', 'chinelos?|sandalias?|slides?|rasteiras?|rasteirinhas?|tamancos?|anabelas?|papetes?|flip flops?|babuches?|crocs|clogs?|tamanco', MODA_ESPORTES),
  r('Camisetas', 'Moda', 'camisetas?|t shirts?|tshirts?|tees?|camisetes?|baby looks?', MODA_ESPORTES),
  r('Camisas', 'Moda', 'camisas?|polos?|jerseys?', MODA_ESPORTES),
  r('Regatas', 'Moda', 'regatas?|tank tops?', MODA_ESPORTES),
  r('Blusas', 'Moda', 'blusas?|blusinhas?|batas?|croppeds?|tricots?|cardigans?|sueteres?|sueter|sweaters?|pulovers?|kimonos?|ponchos?', MODA_ESPORTES),
  r('Tops e sutiãs', 'Moda', 'tops?|sutias?|sutia|bras?|bralettes?', MODA_ESPORTES),
  r('Calças', 'Moda', 'calcas?|pants|trousers|jeans|joggers?|leggings?|tights|pantacourts?|culotes?|pantalonas?|modelador(?:es)? corporal', MODA_ESPORTES),
  r('Shorts e bermudas', 'Moda', 'shorts?|bermudas?|calcao|calcoes|saias? shorts?', MODA_ESPORTES),
  r('Vestidos e saias', 'Moda', 'vestidos?|saias?|dresses?|skirts?', MODA_ESPORTES),
  r('Jaquetas', 'Moda', 'jaquetas?|jackets?|corta vento|windbreakers?|casacos?|coletes?|parkas?|sobretudos?|blazers?|anoraks?|capas? de chuva|capa chuva|ternos?|paletos?', MODA_ESPORTES),
  r('Moletons', 'Moda', 'moletons?|moletom|moletinhos?|hoodies?|sweatshirts?|blusao|blusoes|canguru', MODA_ESPORTES),
  r('Conjuntos e agasalhos', 'Moda', 'conjuntos?(?! de (?:pas|parafusos|panelas|facas|potes|chaves|ferramentas|brocas|talheres|copos|tacas|pratos))|agasalhos?|abrigos?|tracksuits?|track suits?', MODA_ESPORTES),
  r('Macacões', 'Moda', 'macacoes|macacao|macaquinhos?|jardineiras?|jumpsuits?|rompers?|tip tops?', MODA_ESPORTES),
  r('Bodies', 'Moda', 'bodies|bodys?|bodysuits?', MODA_ESPORTES),
  r('Pijamas', 'Moda', 'pijamas?|camisolas?|robes?|roupoes|roupao|sleepwear|baby dolls?', MODA_ESPORTES),
  r('Moda íntima', 'Moda', 'cuecas?|calcinhas?|lingeries?|boxers?|samba cancao|underwear|briefs?|ceroulas?|segunda pele|modeladoras?|cintas? modeladoras?', MODA_ESPORTES),
  r('Moda praia', 'Moda', 'biquinis?|bikinis?|maios?|sungas?|saidas? de praia|swimwear|swimsuits?|kaftans?|cangas?', MODA_ESPORTES),
  r('Meias', 'Moda', 'meias?|meiao|meioes|socks?|meia calca|polainas?', MODA_ESPORTES),
  r('Bonés e chapéus', 'Moda', 'bones?|chapeus?|chapeu|viseiras?|gorros?|toucas?|caps?|bucket hats?|hats?|bandanas?|headbands?|faixas? de cabelo|tiaras?|balaclavas?', MODA_ESPORTES),
  r('Mochilas', 'Moda', 'mochilas?|backpacks?', MODA_ESPORTES),
  r('Bolsas', 'Moda', 'bolsas?|bags?|sacolas?|pochetes?|necessaires?|clutch(?:es)?|totes?|shoulder bags?|bags? de academia|gym sacks?|sacos? de academia|duffels?|porta notebook', MODA_ESPORTES),
  r('Malas de viagem', 'Moda', 'malas?|mala de bordo|bagage(?:m|ns)|suitcases?', ['Casa']),
  r('Carteiras', 'Moda', 'carteiras?|porta cartoes|porta cartao|wallets?|porta documentos|porta moedas'),
  r('Cintos', 'Moda', 'cintos?|belts?|suspensorios?'),
  r('Óculos', 'Moda', 'oculos|sunglasses|armac(?:ao|oes)', MODA_ESPORTES),
  r('Relógios', 'Moda', 'relogios?|watches?', MODA_ESPORTES),
  r('Joias e bijuterias', 'Moda', 'colar(?:es)?|brincos?|aneis|anel|pulseiras?|joias?|bijuterias?|pingentes?|tornozeleiras?|braceletes?|correntes? de (?:prata|ouro|aco)|alianças?|aliancas?|broches?|piercings?'),
  r('Acessórios de moda', 'Moda', 'cadarcos?|palmilhas?|gravatas?|lencos?|cachecois|cachecol|echarpes?|luvas? de (?:inverno|la|couro)|chaveiros?|porta chaves|guarda chuvas?|sombrinhas?|leques?|presilhas?|elasticos? de cabelo|scrunchies?|xuxas?|bottons?|patches?|acessorios para calcados|protetor(?:es)? de calcados', MODA_ESPORTES),

  // Eletrônicos
  r('Televisores', 'Eletrônicos', 'televisor(?:es)?|televisao|smart tvs?|tvs?|qled tvs?|oled tvs?|uhd tvs?', HOME_TECH),
  r('Aparelhos de streaming', 'Eletrônicos', 'tv box|tv boxes|fire tv( stick)?|chromecast|roku|tv stick|apple tv|streaming box|media players?', HOME_TECH),
  r('Notebooks', 'Eletrônicos', 'notebooks?|laptops?|macbooks?|chromebooks?|ultrabooks?|ultrafinos?', TECH),
  r('Computadores', 'Eletrônicos', 'computador(?:es)?|desktops?|imac|pcs? gamer|pc gamer|mini pcs?|pc|pcs|all in one|workstations?|servidor(?:es)?|mac mini|mac studio', TECH),
  r('Monitores', 'Eletrônicos', 'monitor(?:es)?|monitors?', TECH),
  r('Tablets', 'Eletrônicos', 'tablets?|ipads?|galaxy tab|e readers?|kindle|leitor(?:es)? de livros digitais', TECH),
  r('Placas de vídeo', 'Eletrônicos', 'placas? de video|graphics cards?|video cards?|vgas?|placas? graficas?|geforce|radeon rx \\d+', TECH),
  r('Placas-mãe', 'Eletrônicos', 'placas? mae|motherboards?|placas? maes', TECH),
  r('Processadores', 'Eletrônicos', 'processador(?:es)?(?! de alimentos)|cpus?', TECH),
  r('Memórias RAM', 'Eletrônicos', 'memorias? ram|memoria ram|memorias?(?! (?:de|para) (?:camera|celular)| micro sd| sd)|ram ddr\\d|ram memory', TECH),
  r('SSDs', 'Eletrônicos', 'ssds?|nvme|m 2 nvme', TECH),
  r('HDs e armazenamento', 'Eletrônicos', 'hds? externos?|hds? internos?|hd externo|hard drives?|hdd|discos? rigidos?|disco rigido|nas|storages?|gavetas? para (?:hd|ssd)|cases? para (?:hd|ssd)|enclosures?', TECH),
  r('Fontes de alimentação', 'Eletrônicos', 'fontes?(?! de agua)|power supply|psu', TECH),
  r('Gabinetes', 'Eletrônicos', 'gabinetes?(?! (?:de|para) (?:banheiro|cozinha|pia))', TECH),
  r('Coolers e ventoinhas', 'Eletrônicos', 'water coolers?|watercoolers?|coolers?(?! termic)|ventoinhas?|air coolers?|pastas? termicas?|fans? rgb|kit fans?|fan kit|dissipador(?:es)?', TECH),
  r('Kits de hardware', 'Eletrônicos', 'kit upgrade|kits? upgrade|kits? de hardware|kit processador', TECH),
  r('Mouses', 'Eletrônicos', 'mouses?|mice', TECH),
  r('Mousepads', 'Eletrônicos', 'mouse ?pads?|mousepads?|desk ?pads?|deskpads?', TECH),
  r('Teclados', 'Eletrônicos', 'teclados?|keyboards?|keycaps?', TECH),
  r('Fones de ouvido', 'Eletrônicos', 'fones?(?: de ouvido)?|headsets?|headphones?|earbuds?|earphones?|airpods|auricular(?:es)?|galaxy buds|in ears?|intra auricular(?:es)?', TECH),
  r('Microfones', 'Eletrônicos', 'microfones?|microphones?|mics?', TECH),
  r('Webcams', 'Eletrônicos', 'webcams?|web cams?|cameras? (?:para|de) videoconferencia', TECH),
  r('Equipamentos para streaming', 'Eletrônicos', 'placas? de captura|capture cards?|stream decks?|ring lights?|iluminador(?:es)? de led|green screen|bracos? articulados?|mixers? de audio|interfaces? de audio', TECH),
  r('Caixas de som', 'Eletrônicos', 'caixas? de som|caixas? acusticas?|speakers?|alto falantes?|caixas? (?:bluetooth|amplificadas?|portateis?)|subwoofers?|amplificador(?:es)?|receivers?|home theaters?|micro ?systems?|mini ?systems?|aparelhos? de som|sistemas? de som|toca discos|vitrolas?|radios?|echo dot|smart speakers?|jbl (?:go|flip|charge|boombox|partybox)', TECH),
  r('Soundbars', 'Eletrônicos', 'soundbars?|sound bars?', HOME_TECH),
  r('Roteadores e redes', 'Eletrônicos', 'roteador(?:es)?|routers?|repetidor(?:es)?|access points?|switch(?:es)? (?:de rede|gigabit|poe)|switch gerenciavel|switches|placas? de rede|adaptador(?:es)? (?:usb )?(?:wi ?fi|wireless|bluetooth|de rede)|sistemas? mesh|mesh|modems?|cabos? de rede|patch cords?|antenas?', TECH),
  r('Nobreaks e estabilizadores', 'Eletrônicos', 'nobreaks?|no breaks?|estabilizador(?:es)?|filtros? de linha|protetor(?:es)? eletronicos?|dps|reguas? (?:de energia|de tomadas|filtro)|protetor(?:es)? de surto|transformador(?:es)?|autotransformador(?:es)?|inversor(?:es)? de energia', HOME_TECH),
  r('Cabos e adaptadores', 'Eletrônicos', 'cabos?|adaptador(?:es)?|hubs?(?: usb)?|extensor(?:es)?|conversor(?:es)?|splitters?|dock(?:ing)? stations?|docks?|extensoes|extensao|benjamins?|tomadas? inteligentes?|plugues?', TECH),
  r('Carregadores e baterias', 'Celulares', 'carregador(?:es)?|chargers?|power ?banks?|powerbanks?|baterias? (?:externas?|portateis?)|baterias? para (?:celular|notebook)|pilhas?|baterias?|carregamento', TECH),
  r('Pen drives e cartões de memória', 'Eletrônicos', 'pen ?drives?|pendrives?|cart(?:ao|oes) (?:de )?memoria|micro ?sd|sd cards?|cartao micro sd|cartao sd|leitor(?:es)? de cart(?:ao|oes)|flash drives?', TECH),
  r('Impressoras e suprimentos', 'Eletrônicos', 'impressoras?|multifuncional|multifuncionais|printers?|cartuchos?|toners?|tintas? para impressora|refis? de tinta|garrafas? de tinta|scanners?|plotters?|etiquetadoras?|papel fotografico', TECH),
  r('Projetores', 'Eletrônicos', 'projetor(?:es)?|projectors?|telas? de projecao', HOME_TECH),
  r('Câmeras e drones', 'Eletrônicos', 'cameras?|filmadoras?|gopro|drones?|lentes? (?:para camera|objetivas?)|camcorders?|instax|cameras? de seguranca|cameras? ip|dvrs?|nvrs?|baba eletronica|babas? eletronicas?|video porteiros?|campainhas? inteligentes?|tripes?|tripods?|estabilizador(?:es)? (?:para celular|gimbal)|gimbals?', TECH),
  r('Smartwatches', 'Eletrônicos', 'smartwatch(?:es)?|smart watch(?:es)?|relogios? inteligentes?|smartbands?|smart bands?|pulseiras? inteligentes?|apple watch|galaxy watch|mi band|amazfit|wearables?', TECH),
  r('Softwares', 'Eletrônicos', 'softwares?|antivirus|kaspersky|norton|mcafee|office 365|microsoft 365|microsoft office|windows 1[01]|licencas?|assinaturas? digitais?|certificados? digitais?', TECH),
  r('Suportes', 'Eletrônicos', 'suportes?|apoios? (?:de|para) (?:pes|punho|notebook|monitor|celular)|apoio de pe|apoio para pes|bracos? para monitor|mesas? digitalizadoras?|pedestal|pedestais', [...TECH, 'Casa']),
  r('Controles remotos', 'Eletrônicos', 'controles? remotos?|controle remoto|controles? (?:para |da |de |do )?(?:tv|televisao|ar condicionado|split)', HOME_TECH),
  r('Peças de reposição', 'Casa', 'pecas? de reposicao|placas? (?:principal|eletronicas?|de potencia|de controle|da fonte|inverter|interface|evaporadora|condensadora|t con|tcon)|placa principal|termistor(?:es)?|capacitor(?:es)?|serpentinas?|resistencias?|pressostatos?|gaxetas?|termostatos?|dampers?|evaporador(?:es)?|condensador(?:es)?|helices?|modulos? (?:eletronicos?|de controle|de potencia)|sensor(?:es)? (?:de temperatura|degelo|de nivel|ar condicionado)|contatoras?|chaves? seletoras?|motor(?:es)? (?:ventilador|do ventilador|ventilador condensadora|de lavadora|da lavadora|de geladeira|compressor)|compressor(?:es)? (?:de geladeira|para geladeira|rotativo|de ar condicionado)|filtros? secador(?:es)?|valvulas? (?:de expansao|solenoide|de servico|reversora|de entrada de agua)|timers?|bombas? de drenagem|turbinas?|conjuntos? de pas|pas (?:de|para) ventilador|parafusos? e buchas|kit parafusos', HOME_TECH),

  // Celulares
  r('Celulares', 'Celulares', 'celular(?:es)?|smartphones?|iphones?|galaxy (?:s|a|z|m|note)\\d+[a-z]*|galaxy (?:z )?(?:flip|fold)(?: ?\\d+)?|moto (?:g|e)\\d+[a-z]*|motorola (?:moto|edge|razr)|moto edge|razr|redmi(?: note)?|poco [a-z]?\\d|xiaomi \\d+|realme (?:\\d+|c\\d+|note)|telefones? celular(?:es)?|mobile phones?', ['Eletrônicos']),
  r('Capas e películas', 'Celulares', 'capas?|capinhas?|peliculas?|cases?|protetor(?:es)? de tela|vidros? temperados?|skins?|bumpers?', TECH),

  // Games
  r('Jogos', 'Games', 'jogos?|games? (?:para|de) (?:ps\\d|playstation|xbox|nintendo|switch|pc)|game (?:ps\\d|xbox|switch)|midia (?:fisica|digital)', ['Eletrônicos']),
  r('Consoles', 'Games', 'consoles?|video ?games?|playstation(?: \\d)?|ps[45](?: slim| pro)?|xbox (?:series|one)|nintendo switch(?: oled| lite| 2)?|switch (?:oled|lite|2)|steam deck|rog ally|legion go|portal remote player|playstation portal', ['Eletrônicos']),
  r('Controles e volantes', 'Games', 'controles?|joysticks?|gamepads?|dualsense|dualshock|volantes?|cockpits?|pedaleiras?|arcade sticks?|simulador(?:es)?|alavancas? de cambio|flight sticks?', ['Eletrônicos']),
  r('Acessórios para games', 'Games', 'tampas? (?:do|de|da|para) (?:console|playstation|ps\\d|xbox|nintendo)|faceplates?|oculos (?:vr|de realidade virtual)|meta quest|ps vr|playstation vr|bases? de carregamento|cart(?:ao|oes) (?:psn|playstation|xbox|nintendo|steam)|gift cards?|cartoes? presente|cartao presente|acessorios? gamer|espaco gamer', ['Eletrônicos']),
  r('Cadeiras gamer', 'Games', 'cadeiras? gamers?|cadeira gamer|gaming chairs?|cadeiras? (?:de )?gamer', ['Eletrônicos', 'Casa']),
  r('Blocos de montar', 'Brinquedos', 'lego|blocos? de montar|duplo|playmobil|mega bloks|blocos? de construcao|kits? de montar|technic'),
  r('Bonecos e colecionáveis', 'Brinquedos', 'bonecos?|collectibles|action figures?|figuras? de acao|funko|pops?|colecionaveis|colecionavel|miniaturas?|estatuetas?|bitty pop|figures?|figurines?|replicas?|cards? colecionaveis|cartas? colecionaveis|pokemon tcg|booster', ['Games']),
  r('Bonecas', 'Brinquedos', 'bonecas?|barbie|bebes? reborn|reborn|polly|lol surprise|casinhas? de bonecas?'),
  r('Pelúcias', 'Brinquedos', 'pelucias?|plush|ursos? de pelucia|bichos? de pelucia|pets alive'),
  r('Jogos de tabuleiro e quebra-cabeças', 'Brinquedos', 'jogos? de tabuleiro|board games?|quebra cabecas?|puzzles?|jogos? de cartas|baralhos?|uno|domino|xadrez|dama|banco imobiliario|jogos? de mesa', ['Games']),
  r('Carrinhos e veículos', 'Brinquedos', 'carrinhos?(?! de (?:bebe|mao|compras|feira|ferramentas|limpeza))|hot wheels|pistas?|veiculos? de brinquedo|carros? de controle remoto|velotrol|triciclos?|motos? eletricas? infantis?|carros? eletricos? infantis?|helicopteros?|caminhoes? de brinquedo|trens? de brinquedo|playsets?'),
  r('Brinquedos', 'Brinquedos', 'brinquedos?|games hobby|hobbies|toys?|massinhas?|massas? de modelar|play ?doh|slimes?|nerf|lancador(?:es)?|pioes|piao|beyblade|kits? de ciencias?|kits? de experiencias?|instrumentos? musicais? infantis?|tatames?|piscinas? de bolinhas|bolinhas? (?:coloridas|transparentes)|playground|play baby|mordedor(?:es)?|chocalhos?|mobiles?|andador(?:es)?|cozinhas? infantis?|fantasias?|patinetes? infantis?|balancos?|escorregador(?:es)?|cama elastica|brinquedos? educativos?|montessori(?:ana|ano)?|teclas musicais|mr potato head|squishmallows?'),
  r('Livros', 'Livros e Papelaria', 'livros?|livrarias?|box de livros|historias? em quadrinhos|hqs?|mangas? (?:vol|volume)|gibis?|biografias?|romances?'),
  r('Papelaria e artesanato', 'Livros e Papelaria', 'lapis(?: de cor)?|canetas?|marca textos?|marcador(?:es)?|cadernos?|agendas?|estojos?|borrachas?(?! (?:de|da) porta)|apontador(?:es)?|colas?(?: bastao)?|tesouras? escolar(?:es)?|pinceis?(?! de maquiagem)|pincel|tintas? (?:guache|acrilica|para tecido|para artesanato)|telas? para pintura|papel(?:aria)?|folhas? (?:a4|sulfite)|chamequinho|etiquetas?|post its?|blocos? de notas|fichario|pastas?(?! termic)|cartolinas?|eva|feltros?|lantejoulas?|miçangas?|micangas?|giz(?: de cera)?|aquarelas?|sketchbooks?|kits? escolar(?:es)?'),

  // Casa
  r('Sofás', 'Casa', 'sofas?|sofa cama|recamiers?|chaises?|chaise longue|sofa na caixa|modulos? de sofa'),
  r('Poltronas e puffs', 'Casa', 'poltronas?|puffs?|pufes?|pufe|namoradeiras?|apoios? (?:de|para) poltrona'),
  r('Cadeiras e bancos', 'Casa', 'cadeiras?|banquetas?|bancos?(?! de supino| imobiliario)|bancos? altos?|bancos? de madeira|assentos?(?! sanitarios?)', ['Eletrônicos', 'Games']),
  r('Mesas', 'Casa', 'mesas?(?! digitalizadoras?)|escrivaninhas?|bancadas?|mesinhas?|mesa de jantar|aparador(?:es)?', ['Eletrônicos', 'Games']),
  r('Armários e cozinhas', 'Casa', 'armarios?|moveis|cozinhas? (?:completas?|compactas?|moduladas?|planejadas?)|cozinha completa|gabinetes? (?:de|para) (?:banheiro|cozinha|pia)|paneleiros?|balcoes|balcao|cristaleiras?|buffets?|fruteiras? de chao|closets?|guarda roupas?|roupeiros?|comodas?|criados? mudos?|gaveteiros?|sapateiras?|multiuso'),
  r('Estantes e racks', 'Casa', 'estantes?|racks?|paineis? (?:para|de) tv|painel (?:para|de) tv|home (?:suspenso|para tv)|nichos?|prateleiras?|bibliotecas?|cabideiros?'),
  r('Camas e colchões', 'Casa', 'camas?(?! elastica)|cama box|bases? (?:para )?(?:cama|box)|box (?:bau|casal|solteiro|queen|king)|beliches?|bicamas?|colchoes|colchao|cabeceiras?|bercos?|berco|minicamas?|cama montessoriana|camas? de solteiro'),
  r('Cama, mesa e banho', 'Casa', 'toalhas?|colchas?|lencois|lencol|edredons?|edredom|duvets?|cobertor(?:es)?|mantas?|travesseiros?|fronhas?|jogos? de (?:cama|lencol|lencois|toalhas?|banho|mesa)|cobre leitos?|cobre leito|protetor(?:es)? de colchao|saias? de cama|capas? de edredom|capa de edredom|lugares? americanos?|lugar americano|guardanapos?|caminhos? de mesa|panos? de prato|roupoes de banho|kit berco|sacos? de dormir infantil'),
  r('Decoração', 'Casa', 'almofadas?|home decor|decor items|capas? de almofadas?|tapetes?(?! de yoga)|cortinas?|persianas?|quadros?|vasos?(?! sanitarios?)|espelhos?|porta retratos?|relogios? de parede|velas?|aromatizador(?:es)?|difusor(?:es)? de aromas?|esculturas?|enfeites?|flores? artificia(?:is|l)|plantas? artificia(?:is|l)|buques?|arranjos?|cachepots?|caixas? decorativas?|decoracao|natal|arvores? de natal|guirlandas?|bandejas? decorativas?|castical|casticais|adesivos? de parede|papel de parede|capachos?'),
  r('Iluminação', 'Casa', 'luminarias?|lustres?|pendentes?|lampadas?|abajures?|abajur|arandelas?|refletor(?:es)?|spots?|plafons?|fitas? de led|fita led|fitas? led|paineis? de led|painel de led|lanternas?|luzes? de natal|pisca pisca|cordoes? de luz|smart lamps?', ['Eletrônicos']),
  r('Panelas e frigideiras', 'Casa', 'panelas?|jogos? de panelas|conjuntos? de panelas|frigideiras?|cacarolas?|wok|caldeiroes|caldeirao|chapas? (?:de ferro|grill)|grill|grelhas?|panela de pressao|fervedor(?:es)?|cuscuzeiras?|pipoqueiras?|omeleteiras?|leiteiras?|tachos?|chaleiras?(?! eletricas?)'),
  r('Louças e servir', 'Casa', 'pratos?|travessas?|tigelas?|bowls?|saladeiras?|sopeiras?|ramequi(?:m|ns)|jogos? de jantar|aparelhos? de jantar|xicaras?|petisqueiras?|boleiras?|bandejas?|baixelas?|jarras?|molheiras?|manteigueiras?|acucareiros?|queijeiras?|porta frios|fruteiras?|cubas?(?: gastronorm| gn)|cuba gn|sousplats?|rechauds?|cumbucas?|tacas?(?! de campeao)|bules?|garrafas? de vinho|decanters?|bar'),
  r('Utensílios de cozinha', 'Casa', 'assadeiras?|formas?(?: de bolo| de pudim| para)?|talher(?:es)?|faqueiros?|facas?|cutelos?|garfos?|colheres?|colher|conchas?|espatulas?|pegador(?:es)?|tabuas?|potes?|porta mantimentos|mantimentos|escorredor(?:es)?|raladores?|ralador|abridor(?:es)?|descascador(?:es)?|peneiras?|utensilios?|cortador(?:es)?(?! de cabelo| de pelos)|espremedor(?:es)? (?:de limao|de alho|manual)|amassador(?:es)?|batedor(?:es)? manual|fouet|rolos? de massa|pincel culinario|tampas?(?! (?:do|de|da|para) (?:console|playstation|ps\\d|xbox|controle|nintendo))|marmitas?|lancheiras?|porta temperos|saleiros?|moedor(?:es)? de (?:pimenta|sal)|termometros? culinarios?|funis|funil|escumadeiras?|kit churrasco|churrasco|espetos?|afiador(?:es)?|organizador(?:es)? de pia|escorredor de louca|dispenser(?:s)? de detergente'),
  r('Copos, canecas e garrafas', 'Casa', 'copos?|canecas?|garrafas?(?! de tinta)|squeezes?|growlers?|cuias?|bombas? para (?:mate|chimarrao)|bomba para mate|termicos?|termicas?|quenchers?|tumblers?|pilsner glass|glass|mugs?|cantis|cantil|marmitas? termicas?|potes? termicos?|caixas? termicas?|coolers? termicos?|bolsas? termicas?|garrafoes|garrafao', ['Esportes']),
  r('Air fryers', 'Casa', 'air ?fryers?|airfryers?|fritadeiras?(?: eletricas?| sem oleo)?|fritadeira eletrica', ['Eletrônicos']),
  r('Liquidificadores e processadores', 'Casa', 'liquidificador(?:es)?|blenders?|mixers?(?! de audio)|processador(?:es)? de alimentos|mini processador(?:es)?|multiprocessador(?:es)?|batedeiras?|espremedor(?:es)?(?: de frutas| eletricos?)?|extrator(?:es)? de sucos?|centrifugas? de (?:alimentos|sucos?)|juicers?|nutribullet|picador(?:es)?|mixer|kitchen express|copos? de mistura|copo liquidificador', ['Eletrônicos']),
  r('Cafeteiras', 'Casa', 'cafeteiras?|maquinas? de cafe|espresso|expresso|chaleiras? eletricas?|moedor(?:es)? de cafe|capsulas? de cafe|dolce gusto|nespresso|tres coracoes|cappuccino|cafe(?:s)? (?:em graos|moido|capsula)', ['Eletrônicos']),
  r('Micro-ondas', 'Casa', 'micro ?ondas|microondas', ['Eletrônicos']),
  r('Fogões, fornos e cooktops', 'Casa', 'fogoes|fogao|cooktops?|fornos?(?: eletricos?| de embutir| a gas)?|coifas?|depurador(?:es)?|churrasqueiras?(?: eletricas?)?|grills? eletricos?|sanduicheiras?|torradeiras?|panelas? eletricas?|panela eletrica|panelas? de arroz|crock pot|grill eletrico|maquinas? de waffle|waffle', ['Eletrônicos']),
  r('Geladeiras e freezers', 'Casa', 'geladeiras?|refrigerador(?:es)?|freezers?|frigobares?|frigobar|adegas?|french door|side by side|cervejeiras?|expositor(?:es)? refrigerados?|bebedouros?|purificador(?:es)? de agua|filtros? de agua|refis? (?:de|para) (?:filtro|purificador)|refil (?:de|para) (?:filtro|purificador)', ['Eletrônicos']),
  r('Máquinas de lavar', 'Casa', 'maquinas? de lavar|lavadoras?(?! de alta pressao| alta pressao)|lava e seca|lavadora e secadora|secadoras?(?! de cabelo)|tanquinhos?|centrifugas? de roupas?', ['Eletrônicos']),
  r('Lava-louças', 'Casa', 'lava loucas?|lava louca|lavadoras? de loucas?|dishwashers?', ['Eletrônicos']),
  r('Lavadoras de alta pressão', 'Casa', 'lavadoras? de alta pressao|lavadora alta pressao|lavadoras? alta pressao|lavajatos?|lava jatos?|hidrolavadoras?', ['Eletrônicos']),
  r('Ar-condicionado', 'Casa', 'ar condicionados?|ar condicionado|condicionador(?:es)? de ar|ar split|split (?:hi wall|inverter|piso teto|cassete)|climatizador(?:es)?|aquecedor(?:es)?(?! de agua)|desumidificador(?:es)?|umidificador(?:es)?|purificador(?:es)? de ar|cortinas? de ar', ['Eletrônicos']),
  r('Ventiladores', 'Casa', 'ventilador(?:es)?|ventilador de teto|circulador(?:es)?(?: de ar)?|fans? de teto|ceiling fans?|torres? de ventilacao|exaustor(?:es)?', ['Eletrônicos']),
  r('Aspiradores e limpeza', 'Casa', 'aspirador(?:es)?|robos? aspirador(?:es)?|robo aspirador|vassouras?(?: eletricas?)?|enceradeiras?|mops?|limpadoras?|vaporizador(?:es)?|ferros? de passar|ferro a vapor|passadeiras?|steamers?|limpeza|limpador(?:es)?|panos? de limpeza|rodos?|baldes?|esfregoes|esponjas?|detergentes?|desinfetantes?|sabao|sabão|amaciantes?|lustra moveis|multiuso easy clean|easy clean', ['Eletrônicos']),
  r('Organização', 'Casa', 'lixeiras?|cestos?|organizador(?:es)?|caixas? organizadoras?|cabides?|varais?|varal|porta (?:toalhas?|papel|escova|sabonete|shampoo|controle|objetos|joias)|dispensers?|saboneteiras?|kits? (?:de )?banheiro|cestas?|caixas? (?:de|para) armazenamento|sacos? a vacuo|ganchos?|cabideiro|porta trecos|carrinhos? (?:de feira|multiuso|de compras)|caixas? plasticas?'),
  r('Ferramentas', 'Ferramentas e Construção', 'ferramentas?|furadeiras?|parafusadeiras?|serras?|serra (?:circular|tico tico|marmore)|esmerilhadeiras?|lixadeiras?|retificadeiras?|tupias?|plainas?|chaves?(?! (?:luz|seletora|de ignicao|liga desliga))|jogos? de (?:chaves|soquetes|bits|brocas|ferramentas)|alicates?|martelos?|marretas?|trenas?|niveis|nivel(?: a laser)?|micrometros?|paquimetros?|calibrador(?:es)?|calibres?|relogios? comparador(?:es)?|comparador(?:es)?|medidor(?:es)?|multimetros?|alicates? amperimetros?|amperimetros?|fasimetros?|megometros?|terrometros?|termometros?(?! culinarios?)|termo higrometros?|higrometros?|luximetros?|tacometros?|decibelimetros?|torquimetros?|maletas? de ferramentas|caixas? de ferramentas|brocas?|discos? (?:de corte|de desbaste|diamantados?|flap)|compressor(?:es)?(?! de geladeira| para geladeira| rotativo| de ar condicionado)|soldas?|maquinas? de solda|macacos?(?: hidraulicos?| jacare)?|morsas?|tornos?|esquadros?|graminhos?|blocos? padrao|rebitador(?:es)?|grampeador(?:es)?|pistolas? (?:de cola|de pintura|de calor|de ar)|soprador(?:es)?|lupas?|pincas?|estiletes?|formoes|formao|limas?|serrotes?|espatulas? de pintura|desempenadeiras?|colher de pedreiro|betoneiras?|gerador(?:es)?|motosserras?|rocadeiras?|cortador(?:es)? de grama|aparador(?:es)? de grama|aparador de grama|abracadeiras?|parafusos?|porcas?|arruelas?|buchas?|pregos?|tachas?|rebites?|aplicador(?:es)?|data loggers?|endoscopios?|detector(?:es)?|osciloscopios?|alicate|testador(?:es)?|epis?|botinas? de seguranca|luvas? de seguranca|oculos de protecao|capacetes? de seguranca|protetor(?:es)? auricular(?:es)?|mascaras? de protecao|respirador(?:es)?|lixas?|mantas? abrasivas?|rodas? (?:abrasivas?|de lixa)|politriz(?:es)?|talhas?|bits|pontas? (?:conicas?|de solda)|malhas? para desoldar|corta vergalhao|facoes|facao'),
  r('Construção e reforma', 'Ferramentas e Construção', 'porcelanatos?|renovation construction|carpentry|materiais de construcao|pisos?|revestimentos?|azulejos?|tintas?(?! para impressora| guache| acrilica| para tecido| para artesanato)|verniz(?:es)?|selador(?:es)?|massas? (?:corrida|acrilica|plastica)|argamassas?|rejuntes?|cimentos?|cubas?(?! gastronorm| gn)|torneiras?|misturador(?:es)?|chuveiros?|duchas?|vasos? sanitarios?|bacias? sanitarias?|assentos? sanitarios?|assento sanitario|pias?|registros?|valvulas?|tubos?|conexoes|joelhos? (?:pvc|de)|canos?|mangueiras?|portas?(?! (?:retratos?|cartoes|cartao|documentos|moedas|chaves|toalhas?|papel|escova|sabonete|shampoo|controle|objetos|joias|trecos|frios|temperos|mantimentos|notebook))|janelas?|fechaduras?|macanetas?|dobradicas?|ralos?|caixas? d agua|caixa dagua|telhas?|tijolos?|interruptor(?:es)?|tomadas?(?! inteligentes?)|disjuntor(?:es)?|quadros? de distribuicao|fios? eletricos?|fios?|cabos? eletricos?|eletrodutos?|silicones?|durepoxi|vedacao|vedantes?|veda rosca|impermeabilizantes?|adesivos? (?:epoxi|instantaneo|de contato)|colas? (?:de contato|instantanea|epoxi|pu)|lonas?|guarda sol|ombrelones?|piscinas?(?! de bolinhas)|bombas?(?: d agua| de agua| submersas?| centrifugas?)?|aquecedor(?:es)? de agua|boiler|caixas? de gordura|calhas?|grelhas? de piso|kit (?:hidraulico|eletrico)|sifoes|sifao|engates? flexiveis?|reparos? para (?:valvula|registro)|metais sanitarios|acabamentos? (?:de registro|para registro)'),
  r('Pets', 'Casa', 'pets?|pet shop|caes|cachorros?|gatos?|camas? (?:pet|para (?:cachorro|gato|caes))|comedouros?|bebedouros? (?:pet|para (?:caes|gatos))|racoes?|racao|coleiras?|guias? para (?:caes|cachorro)|peitorais? (?:pet|para cachorro)|arranhador(?:es)?|caixas? de transporte|areia sanitaria|tapetes? higienicos?|petiscos? (?:para|pet)|brinquedos? (?:pet|para (?:cachorro|gato))|casinhas? (?:de cachorro|pet)|aquarios?|passaros?|gaiolas?'),
  r('Jardim', 'Casa', 'jardim|jardinagem|regador(?:es)?|vasos? (?:de planta|para plantas)|terra vegetal|substratos?|adubos?|fertilizantes?|sementes?|mudas?|tesouras? de poda|irrigacao|aspersor(?:es)?|mangueiras? de jardim|plantas? naturais?|piscinas? de jardim'),
  r('Bebidas', 'Alimentos e Bebidas', 'bebidas?|beverages|vinhos?|cervejas?|espumantes?|champagnes?|proseccos?|whisky|whiskies|vodkas?|gin|rum|tequilas?|cachacas?|licor(?:es)?|destilados?|sucos?|refrigerantes?|energeticos?|isotonicos?|aguas? (?:mineral|com gas|de coco|tonica)|kombuchas?'),
  r('Alimentos', 'Alimentos e Bebidas', 'food|alimentos?|alimentacao|feijao|arroz|graos?|lentilhas?|grao de bico|chas?|aguas? (?:mineral|com gas|de coco)|azeites?|oleos? de (?:soja|girassol|coco)|vinagres?|molhos?|biscoitos?|bolachas?|chocolates?|bombo(?:m|ns)|doces?|snacks?|salgadinhos?|temperos?|refeicoes?|vapza|cuscuz|milho|batatas?|quinoa|paes|pao|massas? (?:linguine|spaghetti|penne|fusilli|tagliatelle|stelline|integral|de lasanha)|massa|macarrao|geleias?|mel|tomates? pelados?|polpas? de tomate|atum|sardinhas?|frango|carnes?|queijos?|leites?|cafe|canjicas?|granolas?|aveias?|castanhas?|amendoi(?:m|ns)|nozes|frutas? secas?|cestas? de natal|panetones?|kit (?:fim de semana|emergencia|alimentacao|quebra gelo)|delverde|chiaverini|olica'),

  // Beleza
  r('Perfumes', 'Beleza', 'perfumes?|eau de (?:parfum|toilette|cologne)|edp|edt|colonias?|body splash|body mist|deo colonias?|deo colonia|fragrancias?|parfum|insp|extrait|elixir de perfume'),
  r('Maquiagem', 'Beleza', 'maquiagens?|maquiagem|batons?|bases? (?:liquidas?|compactas?|de maquiagem|matte|facial|mineral|stick)|base liquida|rimel|mascaras? de cilios|mascara para cilios|delineador(?:es)?|sombras?|blush|corretivos?|po (?:compacto|facial|solto)|primers?|paletas? (?:de )?(?:sombras?|maquiagem|contorno)|esmaltes?|gloss|lip ?gloss|(?:pinceis|pincel) de maquiagem|lapis (?:de olho|de boca|para olhos|labial)|iluminador(?:es)?(?! de led)|bronzer|contorno|cilios postic|esponjas? de maquiagem|demaquilantes?|removedor(?:es)? de esmalte|kits? de maquiagem|labial|tint|lip tint'),
  r('Cuidados com a pele', 'Beleza', 'cremes?(?! dental| de pentear)|hidratantes?|locoes|locao|protetor(?:es)? solar(?:es)?|protetor solar|filtro solar|bloqueador solar|autobronzeador(?:es)?|bronzeador(?:es)?|sabonetes?|serums?|seruns|serum|tonicos?(?! capilar)|esfoliantes?|mascaras? faciais?|gel(?:es)? de limpeza|agua micelar|oleos? corporais?|manteigas? corporais?|antissinais|vitamina c|acido hialuronico|acido (?:glicolico|salicilico|tranexamico)|niacinamida|retinol|skin ?care|skincare|cuidados? (?:com a pele|faciais?)|limpeza facial|pos sol|repelentes?|gel (?:facial|hidratante)|cicatricure|nivea|neutrogena|sallve|la roche posay|cerave|bepantol|hipoglos|pomadas?|talcos?'),
  r('Cabelos', 'Beleza', 'shampoos?|xampus?|condicionador(?:es)?(?! de ar)|mascaras? (?:capilar(?:es)?|de hidratacao|de tratamento)|cremes? de pentear|creme para pentear|leave ins?|finalizador(?:es)?|tinturas?|coloracao|coloracoes|oleos? capilar(?:es)?|elixir(?:es)? de oleos|ampolas?|tonicos? capilar(?:es)?|escovas? (?:de cabelo|alisadoras?|secadoras?|rotativas?|modeladoras?|para cabelo|raquete)|pranchas?(?! de surf| de natacao| de bodyboard)|chapinhas?|modelador(?:es)? de cachos|babyliss|secador(?:es)?(?: de cabelo)?|difusor(?:es)?(?! de aromas?)|cabelos?|capilar(?:es)?|stylers?|pentes?|progressivas?|queratina|be emotion|kerastase|loreal professionnel|wella|truss|cachos'),
  r('Desodorantes', 'Beleza', 'desodorantes?|antitranspirantes?|deo (?:aerosol|roll on|stick|creme)'),
  r('Barbear e depilação', 'Beleza', 'barbeador(?:es)?|aparador(?:es)? (?:de pelos|de barba|multifuncional|nasal)|aparador(?:es)?(?! de grama)|laminas? de barbear|aparelhos? de barbear|depilador(?:es)?|depilacao|ceras? depilatorias?|espumas? de barbear|gel de barbear|pos barba|balm|oleos? para barba|cuidados? com a barba|maquinas? de cortar cabelo|maquina de corte|cortador(?:es)? de cabelo|cortador(?:es)? de pelos|clippers?|trimmers?|navalhas?|gillette|mach3'),
  r('Higiene pessoal', 'Beleza', 'escovas? (?:de dentes?|dentais?|dental|eletricas?)|escova de dente|cremes? dentais?|creme dental|gel dental|fio dental|fios? dentais?|enxaguantes? bucais?|enxaguante|absorventes?|fraldas?|lencos? umedecidos?|cotonetes?|hastes? flexiveis?|algodao|higiene|intimo|sabonetes? intimos?|papel higienico|preservativos?|lubrificantes? intimos?|coletor(?:es)? menstrua(?:is|l)|irrigador(?:es)? oral|kit (?:de )?higiene'),
  r('Suplementos', 'Saúde', 'suplementos?|supplements|vitaminas?(?! c)|polivitaminicos?|multivitaminicos?|colagenos?|colageno|omega 3|whey(?: protein)?|creatina|proteinas?|probioticos?|totavit|peptan|pre treinos?|bcaa|glutamina|termogenicos?|albumina|hipercaloricos?', ['Esportes']),
  r('Saúde e bem-estar', 'Saúde', 'medicamentos?|medicines|pharmacy|farmacia|health wellbeing|remedios?|comprimidos?|capsulas?(?! de cafe)|caps|xaropes?|analgesicos?|antialergicos?|anti inflamatorios?|dipirona|paracetamol|ibuprofeno|advil|dorflex|termometros? (?:digital|clinico|infravermelho)|oximetros?|inalador(?:es)?|nebulizador(?:es)?|curativos?|esparadrapos?|gazes?|ataduras?|bandage(?:m|ns)|aparelhos? de pressao|medidor(?:es)? de pressao|monitor(?:es)? de pressao|glicosimetros?|tiras? (?:reagentes?|de glicose)|testes? de (?:gravidez|covid|ovulacao)|gel ginecologico|pomada|sachets?|sache|efervescentes?|gotas|spray nasal|soro fisiologico|massageador(?:es)?|poltronas? de massagem|almofadas? massageadoras?|termica (?:gel|bolsa)|bolsas? de (?:gel|agua quente)|mg\\b.*\\b(?:comprimidos?|capsulas?)|disfor'),
  r('Kits de beleza', 'Beleza', 'kits? (?:de )?(?:beleza|presente|skincare|cuidados)|necessaire de beleza|estojos? (?:de )?(?:perfume|maquiagem|presente)'),

  // Esportes
  r('Bolas', 'Esportes', 'bolas?(?! suica| de pilates)|balls?|bolas? de futebol|bola de futebol'),
  r('Bicicletas e acessórios', 'Esportes', 'bicicletas?(?! ergometricas?)|bikes?|bmx|mountain bikes?|mtb|aro \\d{2}|pneus?(?: de bicicleta)?|camaras? de ar|seli(?:m|ns)|pedal|pedais|guidoes|guidao|bombas? de ar|bomba de encher|ciclismo|ciclocomputador(?:es)?|cadeados? de bicicleta|(?:farol|farois) de bicicleta|bagageiros?|garupas?|cestinhas? de bicicleta'),
  r('Musculação e fitness', 'Esportes', 'halteres?|halter|anilhas?|kettlebells?|barras?(?: de musculacao| olimpicas?| de pull up)?|caneleiras? de peso|caneleira de peso|elasticos?|faixas? elasticas?|mini bands?|colchonetes?|tapetes? de yoga|yoga mats?|mats? de yoga|yoga|pilates|esteiras?(?: ergometricas?| eletricas?)?|bicicletas? ergometricas?|ergometricas?|eliptico|elipticos|transport|steps?|cordas? de pular|corda naval|bancos? de supino|supino|estac(?:ao|oes) de musculacao|abdominal|abdominais|rolos? de espuma|rolo de liberacao|bolas? suicas?|bola suica|bola de pilates|hand ?grips?|munhequeiras?|cintos? de musculacao|luvas? de musculacao|luvas? de academia|crossfit|b crossfit|wall ball|medicine ball|slam ball|power bags?|fitness|academia|treino funcional|plataformas? vibratorias?|trampoli(?:m|ns)|jump'),
  r('Lutas', 'Esportes', 'luvas? de (?:boxe|muay thai|muay thay|mma|luta)|luva de boxe|bandage(?:m|ns) (?:de boxe|para lutas?)|protetor(?:es)? bucal(?:is)?|protetor bucal|sacos? de pancada|saco de pancadas|aparador(?:es)? de chute|manoplas?|kimonos? de (?:judo|jiu jitsu|karate)|faixas? de (?:judo|jiu jitsu|karate)|bocal|boxe|muay thai|jiu jitsu|judo|karate|taekwondo|mma'),
  r('Proteção esportiva', 'Esportes', 'caneleiras?|joelheiras?|cotoveleiras?|tornozeleiras? (?:de compressao|esportivas?|elasticas?)|munhequeira|bandage(?:m|ns) (?:elasticas?|adesivas?|neuromusculares?)|bandagem elastica|kinesio|luvas? de goleiro|luva de goleiro|luvas?(?! de (?:inverno|la|couro|seguranca))|capacetes?(?! de seguranca)|protetor(?:es)? (?:de canela|de tornozelo)|coquilhas?|ombreiras?'),
  r('Raquetes e acessórios', 'Esportes', 'raquetes?|rackets?|bolinhas? de tenis|petecas?|badminton|beach tennis|padel|squash|tenis de mesa|ping pong|mesas? de ping pong|redes? de tenis|overgrips?|grips? para raquete|cordas? para raquete'),
  r('Natação', 'Esportes', 'oculos de natacao|toucas? de natacao|touca de natacao|nadadeiras?|pranchas? de natacao|pullbuoy|pull buoy|snorkel|mascaras? de mergulho|mergulho|natacao|boias?|coletes? salva vidas|colete salva vidas|surf|pranchas? de (?:surf|bodyboard)|bodyboard|stand up paddle|sup'),
  r('Camping e aventura', 'Esportes', 'barracas?|camping adventure|sacos? de dormir|isolantes? termicos?|colchoes? infla(?:veis|vel)|colchao inflavel|redes? de (?:dormir|descanso)|fogareiros?|camping|trilha|trekking|bast(?:ao|oes) de caminhada|canivetes?|facas? de (?:caca|sobrevivencia)|lanternas? de cabeca|headlamps?|mochilas? cargueiras?|cadeiras? de praia|cadeira de praia|guarda sol de praia|pesca|varas? de pesca|molinetes?|carretilhas?|iscas?|anzois|binoculos?|bussolas?|kit sobrevivencia'),
  r('Skates e patins', 'Esportes', 'skates?|patins|patinetes?(?! infantis?)|longboards?|hoverboards?|scooters?|rodas? de skate|shapes? de skate|patinete eletrico'),
  r('Futebol e esportes coletivos', 'Esportes', 'redes? de gol|traves?|apitos?|coletes? de treino|cones? de treino|cones?|bracadeiras? de capitao|kit treino|marcador(?:es)? de campo|escadas? de agilidade|chapeuzinhos?|placar(?:es)?|cestas? de basquete|tabelas? de basquete|redes? de volei|bombas? de encher bola|futebol|futsal|volei|basquete|handebol', ['Moda']),
  r('Troféus e medalhas', 'Esportes', 'trofeus?|trofeu|medalhas?|taças? de campeao|tacas? de campeao|placas? de homenagem|estatuetas? (?:chuteira|bola|futebol)'),
  r('Peças e acessórios para moto', 'Automotivo', 'motos?|motocicletas?|capacetes? (?:de moto|fechados?|abertos?|articulados?|escamoteaveis?|off road|ls2|norisk|pro tork|bieffe|mt)|capacete (?:ls2|norisk|pro tork|bieffe|mt|kraft|peels|asx)|kit relacao|relacao (?:cb|cg|titan|fan|xre|bros)|pastilhas? de freio|pastilha freio|lonas? de freio|lona freio|discos? de freio|manetes?|retrovisor(?:es)?|guidoes? de moto|punhos?|baus? de moto|bau|bauletos?|antena corta pipa|protetor(?:es)? de carter|protetor de motor|slider|cavaletes?|stop freio|carenage(?:m|ns)|paralamas?|piscas?|lanterna traseira|(?:farol|farois) de moto|velas? de ignicao|corrente de transmissao|coroa e pinhao|pinhao|coroas?|cabos? de (?:embreagem|acelerador|velocimetro)|embreage(?:m|ns)|amortecedor(?:es)?|escapamentos?|ponteiras?|pneus? de moto|camara de ar moto|oleo (?:de motor|para motor|2t|4t)|lubrificantes? de corrente|capas? para moto|jaquetas? motociclista|luvas? de moto|botas? de motociclista|cg 1\\d0|titan 1\\d0|cb 300|xre|bros 1\\d0|biz 1\\d0|pop 1\\d0|fazer 250|factor|burgman|twister|zouil|cbx|kyt|bombas? de combustivel|bomba combustivel|refil bomba'),
  r('Peças automotivas', 'Automotivo', 'automotiv[oa]s?|carros?(?! de controle| eletricos? infantis?)|veiculos?(?! de brinquedo)|limitador(?:es)? de porta|adesivos? (?:do capo|automotivos?|de carro)|para choques?|para choque|retrovisor(?:es)? (?:de carro|automotivo)|tapetes? automotivos?|capas? (?:de banco|para banco)|som automotivo|centrais? multimidia|central multimidia|multimidia automotiva|alto falantes? automotivos?|pneus? (?:aro|de carro)|calotas?|rodas? de liga|baterias? automotivas?|palhetas?|limpador(?:es)? de para brisa|aromatizantes? de carro|compressor(?:es)? de ar portateis?|carregador(?:es)? veicular(?:es)?|suportes? veicular(?:es)?|cameras? de re|sensor(?:es)? de estacionamento|engates?|racks? de teto|bagageiros? de teto|macacos? de carro|cabos? de bateria|kit (?:gnv|xenon|led farol)|lampadas? (?:automotivas?|de farol)|(?:farol|farois)|lanternas? (?:traseiras?|automotivas?)|troller|courier|gol|palio|uno mille|celta|corsa|fiesta|ka|onix|hb20|civic|corolla'),
];

// Partner categories that name replacement parts or accessories for a device: the device words in the
// title (TV, ar-condicionado, geladeira) describe compatibility, not the product itself.
const PART_CATEGORY = /\b(?:pecas de reposicao|pecas e acessorios|acessorios para eletrodomesticos|appliance spares|television accessories|parts accessories|pecas? para)\b/;
// Broad partner labels that cover many kinds of product and therefore never decide a type.
const BROAD_CATEGORY = /^(?:computers notebooks|kids clothing|womens clothing|mens clothing|bags accessories|fashion accessories|home utilities|commerce retail|industry production|electronics technology|sports leisure|health beauty|components accessories|others|todos|services|natural products|eletronicos|casa|moda|esportes|beleza|games|celulares)$/;

export function normalizeTaxonomyText(value: string) {
  return decodeHTML(value).replace(/<[^>]*>/g, ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[®™©]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** The type whose words appear first in the text; on a tie the longer phrase wins. */
export function typeInText(text: string): Rule | null {
  const n = normalizeTaxonomyText(text);
  if (!n) return null;
  let best: { rule: Rule; index: number; length: number } | null = null;
  for (const rule of TYPE_RULES) {
    const match = rule.pattern.exec(n);
    if (!match) continue;
    if (!best || match.index < best.index || (match.index === best.index && match[0].length > best.length)) best = { rule, index: match.index, length: match[0].length };
  }
  return best?.rule ?? null;
}

const partnerCategories = (input: ProductTaxonomyInput) =>
  [input.merchant_category_path, input.product_type, input.merchant_category, input.category_path, input.category, input.category_name]
    .filter((value): value is string => Boolean(value?.trim()) && !/^MLB\d+$/.test(value!.trim()));

/** Category segments from most to least specific (the last segment of a path is the most specific). */
function categorySegments(input: ProductTaxonomyInput) {
  return partnerCategories(input).flatMap(value => value.split(/\s*(?:>|\||\/| - )\s*/).reverse()).map(normalizeTaxonomyText).filter(segment => segment && !BROAD_CATEGORY.test(segment));
}

const ruleByName = new Map(TYPE_RULES.map(rule => [rule.name, rule]));
export const taxonomyRule = (name: string) => ruleByName.get(name) ?? null;

export function productTypeRule(input: ProductTaxonomyInput): Rule | null {
  const categories = partnerCategories(input).map(normalizeTaxonomyText);
  if (categories.some(category => PART_CATEGORY.test(category))) return ruleByName.get('Peças de reposição') ?? null;
  const title = input.grouped_title || input.title || '';
  // Last resort: a store whose name names what it sells (livraria, ferramentas, móveis).
  return typeInText(title) ?? categorySegments(input).map(typeInText).find(Boolean) ?? typeInText(input.store || input.merchant_name || '') ?? null;
}


/** One department and one type for every product; unknown kinds become "Outros" inside the department. */
export function classifyProduct(input: ProductTaxonomyInput): { department: SiteCategory; type: string } {
  const rule = productTypeRule(input);
  const current = isDepartment(input.categoryName) ? input.categoryName : null;
  if (rule) {
    // The store's site category stays when the type belongs there; otherwise the type's own department.
    const department = current && (current === rule.department || rule.also.includes(current)) ? current : rule.department;
    return { department, type: rule.name };
  }
  const fromCategory = partnerCategories(input).map(value => DEPARTMENTS.find(name => normalizeTaxonomyText(name) === normalizeTaxonomyText(value))).find(Boolean);
  return { department: current ?? fromCategory ?? 'Casa', type: OTHER_TYPE };
}

/** Bump when the rules change so the scheduled healer reclassifies every record. */
export const TAXONOMY_VERSION = 3;
export const departmentTypeValue = (department: string, type: string) => `${department} > ${type}`;
/** Records written by an older writer or under older rules. */
export const OUTDATED_TAXONOMY = `NOT taxonomy_version:${TAXONOMY_VERSION}`;
export const TAXONOMY_INPUT_ATTRIBUTES = ['title', 'grouped_title', 'categoryName', 'merchant_category', 'category', 'product_type', 'category_path', 'category_name', 'merchant_category_path', 'store', 'merchant_name'] as const;

/** Index fields written next to the record; listings filter and count by them. */
export function taxonomyFields(input: ProductTaxonomyInput) {
  const { department, type } = classifyProduct(input);
  return { department, site_type: type, department_type: departmentTypeValue(department, type), taxonomy_version: TAXONOMY_VERSION };
}
