import { decodeHTML } from 'entities';
import { DEPARTMENTS, isDepartment, type Department } from './departments';
import { isMedicine } from './medicine-policy';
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
  r('Tênis', 'Moda', 'calcados? (?:para|de) tenis|sapatos? de (?:caminhada|corrida)|snkrs|tenis|sneakers?|running shoes?|trainers?|sapatenis', MODA_ESPORTES),
  r('Chuteiras', 'Moda', 'chuteiras?|football boots?', MODA_ESPORTES),
  r('Sapatos', 'Moda', 'sapatos?|sapatilhas?|mocassins?|mocassim|scarpins?|oxfords?|calcados?|loafers?|slip ons?|alpargatas?|espadrilles?|botinas?', MODA_ESPORTES),
  r('Botas', 'Moda', 'botas?|coturnos?|galochas?', MODA_ESPORTES),
  r('Chinelos e sandálias', 'Moda', 'mules?|chinelos?|sandalias?|slides?|rasteiras?|rasteirinhas?|tamancos?|anabelas?|papetes?|flip flops?|babuches?|crocs|clogs?|tamanco', MODA_ESPORTES),
  r('Camisetas', 'Moda', 'camisetas?|t shirts?|tshirts?|tees?|camisetes?|baby looks?', MODA_ESPORTES),
  r('Camisas', 'Moda', 'camisas?|polos?|jerseys?', MODA_ESPORTES),
  r('Regatas', 'Moda', 'blusas? de alca|regatas?|tank tops?', MODA_ESPORTES),
  r('Blusas', 'Moda', 'blusas?|blusinhas?|batas?|croppeds?|tricots?|cardigans?|sueteres?|sueter|sweaters?|pulovers?|kimonos?|ponchos?', MODA_ESPORTES),
  r('Tops e sutiãs', 'Moda', 'tops?|sutias?|sutia|bras?|bralettes?', MODA_ESPORTES),
  r('Calças', 'Moda', 'calcas?|pants|trousers|jeans|joggers?|leggings?|tights|pantacourts?|culotes?|pantalonas?|modelador(?:es)? corporal', MODA_ESPORTES),
  r('Shorts e bermudas', 'Moda', 'jhorts|shorts?|bermudas?|calcao|calcoes|saias? shorts?', MODA_ESPORTES),
  r('Vestidos e saias', 'Moda', 'vestidos?|saias?|minissaias?|dresses?|skirts?', MODA_ESPORTES),
  r('Jaquetas', 'Moda', 'jaquetas?|jackets?|corta vento|windbreakers?|casacos?|coletes?|parkas?|sobretudos?|blazers?|anoraks?|capas? de chuva|capa chuva|ternos?|paletos?', MODA_ESPORTES),
  r('Moletons', 'Moda', 'blusas? (?:de )?(?:moletom|capuz|com capuz|de treino)|moletons?|moletom|moletinhos?|hoodies?|sweatshirts?|blusao|blusoes|canguru', MODA_ESPORTES),
  r('Conjuntos e agasalhos', 'Moda', 'kits? (?:[a-z]+ ){0,4}camisas? (?:e )?(?:bermudas?|shorts?)|conjuntos?(?! de (?:pas|parafusos|panelas|facas|potes|chaves|ferramentas|brocas|talheres|copos|tacas|pratos))|agasalhos?|abrigos?|tracksuits?|track suits?', MODA_ESPORTES),
  r('Macacões', 'Moda', 'macacoes|macacao|macaquinhos?|jardineiras?|jumpsuits?|rompers?|tip tops?', MODA_ESPORTES),
  r('Bodies', 'Moda', 'bodies|bodys?|bodysuits?', MODA_ESPORTES),
  r('Pijamas', 'Moda', 'pijamas?|camisolas?|robes?|roupoes|roupao|sleepwear|baby dolls?', MODA_ESPORTES),
  r('Moda íntima', 'Moda', 'cuecas?|calcinhas?|lingeries?|boxers?|samba cancao|underwear|briefs?|ceroulas?|segunda pele|modeladoras?|cintas? modeladoras?', MODA_ESPORTES),
  r('Moda praia', 'Moda', 'biquinis?|bikinis?|maios?|sungas?|saidas? de praia|swimwear|swimsuits?|kaftans?|cangas?', MODA_ESPORTES),
  r('Meias', 'Moda', 'meias?|meiao|meioes|socks?|meia calca|polainas?', MODA_ESPORTES),
  r('Bonés e chapéus', 'Moda', 'bones?|chapeus?|chapeu|viseiras?|gorros?|toucas?|caps?|bucket hats?|hats?|bandanas?|headbands?|faixas? de cabelo|tiaras?|balaclavas?', MODA_ESPORTES),
  r('Mochilas', 'Moda', 'mochilas?|backpacks?', MODA_ESPORTES),
  r('Bolsas', 'Moda', 'cintos? (?:de )?(?:corrida|running)|cases? (?:de )?(?:nylon|couro|lona|duplo|essencial|duo)|bolsas?|bags?|sacolas?|pochetes?|necessaires?|clutch(?:es)?|totes?|shoulder bags?|bags? de academia|gym sacks?|sacos? de academia|duffels?|porta notebook', MODA_ESPORTES),
  r('Malas de viagem', 'Moda', 'malas?|mala de bordo|bagage(?:m|ns)|suitcases?', ['Casa']),
  r('Carteiras', 'Moda', 'carteiras?|porta cartoes|porta cartao|wallets?|porta documentos|porta moedas'),
  r('Cintos', 'Moda', 'cintos?|belts?|suspensorios?'),
  r('Óculos', 'Moda', 'oculos|sunglasses|armac(?:ao|oes)', MODA_ESPORTES),
  r('Relógios', 'Moda', 'relogios?|watches?', MODA_ESPORTES),
  r('Joias e bijuterias', 'Moda', 'berloques?|colar(?:es)?|brincos?|aneis|anel|pulseiras?|joias?|bijuterias?|pingentes?|tornozeleiras?|braceletes?|correntes? de (?:prata|ouro|aco)|alianças?|aliancas?|broches?|piercings?'),
  r('Acessórios de moda', 'Moda', 'chaveiros?|prende camisas?|esticador(?:es)? de camisas?|porta oculos|cadarcos?|palmilhas?|gravatas?|lencos?|cachecois|cachecol|echarpes?|luvas? de (?:inverno|la|couro)|chaveiros?|porta chaves|guarda chuvas?|sombrinhas?|leques?|presilhas?|elasticos? de cabelo|scrunchies?|xuxas?|bottons?|patches?|acessorios para calcados|protetor(?:es)? de calcados', MODA_ESPORTES),

  // Eletrônicos
  r('Televisores', 'Eletrônicos', 'televisor(?:es)?|televisao|smart tvs?|tvs?|qled tvs?|oled tvs?|uhd tvs?', HOME_TECH),
  r('Aparelhos de streaming', 'Eletrônicos', 'tv box|tv boxes|fire tv( stick)?|chromecast|roku|tv stick|apple tv|streaming box|media players?', HOME_TECH),
  r('Notebooks', 'Eletrônicos', 'notebooks?|laptops?|macbooks?|chromebooks?|ultrabooks?|ultrafinos?', TECH),
  r('Computadores', 'Eletrônicos', 'computador(?:es)?|desktops?|imac|pcs? gamer|pc gamer|mini pcs?|pc|pcs|all in one|workstations?|servidor(?:es)?|mac mini|mac studio', TECH),
  r('Monitores', 'Eletrônicos', 'monitor(?:es)?|monitors?', TECH),
  r('Tablets', 'Eletrônicos', 'mesas? digitalizadoras?|pen displays?|canetas? (?:touch|stylus|para mesa digitalizadora|digita(?:l|is))|tablets?|ipads?|galaxy tab|e readers?|kindle|leitor(?:es)? de livros digitais', TECH),
  r('Placas de vídeo', 'Eletrônicos', 'placas? de video|graphics cards?|video cards?|vgas?|placas? graficas?|geforce|radeon rx \\d+', TECH),
  r('Placas-mãe', 'Eletrônicos', 'placas? mae|motherboards?|placas? maes', TECH),
  r('Processadores', 'Eletrônicos', 'processador(?:es)?(?! de alimentos)|cpus?', TECH),
  r('Memórias RAM', 'Eletrônicos', 'memorias? ram|memoria ram|memorias?(?! (?:de|para) (?:camera|celular)| micro sd| sd)|ram ddr\\d|ram memory', TECH),
  r('SSDs', 'Eletrônicos', 'ssds?|nvme|m 2 nvme', TECH),
  r('HDs e armazenamento', 'Eletrônicos', 'carteiras? (?:hardware )?(?:de |para )?criptomoedas?|placas? de recuperacao|ledger (?:nano|stax|flex)|hds? externos?|hds? internos?|hd externo|hard drives?|hdd|discos? rigidos?|disco rigido|nas|storages?|gavetas? para (?:hd|ssd)|cases? para (?:hd|ssd)|enclosures?', TECH),
  r('Fontes de alimentação', 'Eletrônicos', 'fontes?(?! de agua)|power supply|psu', TECH),
  r('Gabinetes', 'Eletrônicos', 'gabinetes?(?! (?:de|para) (?:banheiro|cozinha|pia))', TECH),
  r('Coolers e ventoinhas', 'Eletrônicos', 'water coolers?|watercoolers?|coolers?(?! termic)|ventoinhas?|air coolers?|pastas? termicas?|fans? rgb|kit fans?|fan kit|dissipador(?:es)?', TECH),
  r('Kits de hardware', 'Eletrônicos', 'kits? gamer|kit upgrade|kits? upgrade|kits? de hardware|kit processador', TECH),
  r('Mouses', 'Eletrônicos', 'mouses?|mice', TECH),
  r('Mousepads', 'Eletrônicos', 'mouse ?pads?|mousepads?|desk ?pads?|deskpads?', TECH),
  r('Teclados', 'Eletrônicos', 'teclados?|keyboards?|keycaps?', TECH),
  r('Fones de ouvido', 'Eletrônicos', 'fones?(?: de ouvido)?|headsets?|headphones?|earbuds?|earphones?|airpods|auricular(?:es)?|galaxy buds|in ears?|intra auricular(?:es)?', TECH),
  r('Microfones', 'Eletrônicos', 'microfones?|microphones?|mics?', TECH),
  r('Webcams', 'Eletrônicos', 'webcams?|web cams?|cameras? (?:para|de) videoconferencia', TECH),
  r('Equipamentos para streaming', 'Eletrônicos', 'mesas? controladoras?|mesas? de (?:som|mixagem|audio)|placas? de captura|capture cards?|stream decks?|ring lights?|iluminador(?:es)? de led|green screen|bracos? articulados?|mixers? de audio|interfaces? de audio', TECH),
  r('Caixas de som', 'Eletrônicos', 'caixas? som|caixas? de som|caixas? acusticas?|speakers?|alto falantes?|caixas? (?:bluetooth|amplificadas?|portateis?)|subwoofers?|amplificador(?:es)?|receivers?|home theaters?|micro ?systems?|mini ?systems?|aparelhos? de som|sistemas? de som|toca discos|vitrolas?|radios?|echo dot|smart speakers?|jbl (?:go|flip|charge|boombox|partybox)', TECH),
  r('Soundbars', 'Eletrônicos', 'home theater soundbar|soundbars?|sound bars?', HOME_TECH),
  // Wi-Fi equipment and the wired network gear sold next to it are separate types, so the Wi-Fi filter reads only devices that have Wi-Fi.
  r('Roteadores Wi-Fi', 'Eletrônicos', 'kits? starlink|starlink|roteador(?:es)?|routers?|repetidor(?:es)?|extensor(?:es)? de (?:sinal|alcance)|range extenders?|access points?|sistemas? mesh|(?:wi ?fi|roteador(?:es)?) mesh|modems?', TECH),
  r('Cabos, switches e adaptadores', 'Eletrônicos', 'switch(?:es)? de mesa|switch(?:es)?(?=.*\\b\\d+ portas\\b)|fontes? (?=.*\\bpoe\\b)|switch(?:es)? (?:de rede|gigabit|poe)|switch gerenciavel|switches|placas? de rede|adaptador(?:es)? (?:usb )?(?:wi ?fi|wireless|bluetooth|de rede)|cabos? de rede|patch cords?|antenas?', TECH),
  r('Nobreaks e estabilizadores', 'Eletrônicos', 'pdus?|baterias? seladas?|baterias? (?:para |de )nobreak|baterias? vrla|nobreaks?|no breaks?|estabilizador(?:es)?|filtros? de linha|protetor(?:es)? eletronicos?|dps|reguas? (?:de energia|de tomadas|filtro)|protetor(?:es)? de surto|transformador(?:es)?|autotransformador(?:es)?|inversor(?:es)? de energia', HOME_TECH),
  r('Cabos e adaptadores', 'Eletrônicos', 'cabos?|adaptador(?:es)?|hubs?(?: usb)?|extensor(?:es)?|conversor(?:es)?|splitters?|dock(?:ing)? stations?|docks?|extensoes|extensao|benjamins?|tomadas? inteligentes?|plugues?', TECH),
  r('Carregadores e baterias', 'Celulares', 'fontes? (?:carregador|de carregador|turbo)|carregador(?:es)?|chargers?|power ?banks?|powerbanks?|baterias? (?:externas?|portateis?)|baterias? para (?:celular|notebook)|pilhas?|baterias?|carregamento', TECH),
  r('Pen drives e cartões de memória', 'Eletrônicos', 'pen ?drives?|pendrives?|cart(?:ao|oes) (?:de )?memoria|micro ?sd|sd cards?|cartao micro sd|cartao sd|leitor(?:es)? de cart(?:ao|oes)|flash drives?', TECH),
  r('Impressoras e suprimentos', 'Eletrônicos', 'filamentos?|leitor(?:es)? (?:de )?codigos? de barras|bobinas? termicas?|impressoras?|multifuncional|multifuncionais|printers?|cartuchos?|toners?|tintas? para impressora|refis? de tinta|garrafas? de tinta|scanners?|plotters?|etiquetadoras?|papel fotografico', TECH),
  r('Projetores', 'Eletrônicos', 'projetor(?:es)?|projectors?|telas? de projecao', HOME_TECH),
  r('Câmeras e drones', 'Eletrônicos', 'cameras?|filmadoras?|gopro|drones?|lentes? (?:para camera|objetivas?)|camcorders?|instax|cameras? de seguranca|cameras? ip|dvrs?|nvrs?|baba eletronica|babas? eletronicas?|video porteiros?|campainhas? inteligentes?|tripes?|tripods?|estabilizador(?:es)? (?:para celular|gimbal)|gimbals?', TECH),
  r('Smartwatches', 'Eletrônicos', 'monitor(?:es)? cardiacos?|relogios? smart ?watch(?:es)?|smartwatch(?:es)?|smart watch(?:es)?|relogios? inteligentes?|smartbands?|smart bands?|pulseiras? inteligentes?|apple watch|galaxy watch|mi band|amazfit|wearables?', TECH),
  r('Softwares', 'Eletrônicos', 'softwares?|antivirus|kaspersky|norton|mcafee|office 365|microsoft 365|microsoft office|windows 1[01]|licencas?|assinaturas? digitais?|certificados? digitais?', TECH),
  r('Suportes', 'Eletrônicos', 'mouse bungees?|bases? (?:com cooler )?(?:para|de) notebook|bases? de mesa|mesas? (?:dobravel )?(?:de colo|de apoio)(?=.*\\bnotebook\\b)|lapdesks?|suportes?|apoios? (?:de|para) (?:pes|punho|notebook|monitor|celular)|apoio de pe|apoio para pes|bracos? para monitor|pedestal|pedestais', [...TECH, 'Casa']),
  r('Controles remotos', 'Eletrônicos', 'controles? remotos?|controle remoto|controles? (?:para |da |de |do )?(?:tv|televisao|ar condicionado|split)', HOME_TECH),
  r('Peças e reparos', 'Eletrônicos', 'telas? (?:hdr |led |lcd )?(?:da |de |para )(?:smart )?tv|kits? (?:de )?reguas? de led|reguas? de led|barras? de led (?:para |da |de )?(?:tv|televisor|monitor)|cabos? flat (?:da |de |para )?(?:tv|televisor|monitor)|telas? de cristal liquido|backlights?|placas? (?:principal|t con|tcon|da fonte|de fonte) (?:da |de |para )?(?:tv|televisor|monitor|soundbar|notebook)'),
  r('Peças de reposição', 'Casa', 'pecas? de reposicao|placas? (?:principal|eletronicas?|de potencia|de controle|da fonte|inverter|interface|evaporadora|condensadora|t con|tcon)|placa principal|termistor(?:es)?|capacitor(?:es)?|serpentinas?|resistencias?|pressostatos?|gaxetas?|termostatos?|dampers?|evaporador(?:es)?|condensador(?:es)?|helices?|modulos? (?:eletronicos?|de controle|de potencia)|sensor(?:es)? (?:de temperatura|degelo|de nivel|ar condicionado)|contatoras?|chaves? seletoras?|motor(?:es)? (?:ventilador|do ventilador|ventilador condensadora|de lavadora|da lavadora|de geladeira|compressor)|compressor(?:es)? (?:de geladeira|para geladeira|rotativo|de ar condicionado)|filtros? secador(?:es)?|valvulas? (?:de expansao|solenoide|de servico|reversora|de entrada de agua)|timers?|bombas? de drenagem|turbinas?|conjuntos? de pas|pas (?:de|para) ventilador|parafusos? e buchas|kit parafusos', HOME_TECH),

  // Celulares
  r('Celulares', 'Celulares', 'celular(?:es)?|smartphones?|iphones?|galaxy (?:s|a|z|m|note)\\d+[a-z]*|galaxy (?:z )?(?:flip|fold)(?: ?\\d+)?|moto (?:g|e)\\d+[a-z]*|motorola (?:moto|edge|razr)|moto edge|razr|redmi(?: note)?|poco [a-z]?\\d|xiaomi \\d+|realme (?:\\d+|c\\d+|note)|telefones? celular(?:es)?|mobile phones?', ['Eletrônicos']),
  r('Capas e películas', 'Celulares', '(?:capas?|cases?|bumpers?|skins?)(?=.*\\b(?:celular(?:es)?|smartphones?|iphones?|galaxy|motorola|moto [egz]|xiaomi|redmi|poco|realme|samsung|ipad|tablets?|kindle|airpods|buds|apple watch|magsafe|compativel|a\\d{2}|s\\d{2}|g\\d{2}|pro max)\\b)|capinhas?|peliculas?|protetor(?:es)? de tela|vidros? temperados?', TECH),

  // Games
  r('Jogos', 'Games', 'jogos?|games? (?:para|de) (?:ps\\d|playstation|xbox|nintendo|switch|pc)|game (?:ps\\d|xbox|switch)|midia (?:fisica|digital)', ['Eletrônicos']),
  r('Consoles', 'Games', 'consoles?|video ?games?|playstation(?: \\d)?|ps[45](?: slim| pro)?|xbox (?:series|one)|nintendo switch(?: oled| lite| 2)?|switch (?:oled|lite|2)|steam deck|rog ally|legion go|portal remote player|playstation portal', ['Eletrônicos']),
  r('Controles e volantes', 'Games', 'pedais (?:logitech|thrustmaster|fanatec|moza)|pedais? (?:para|de) (?:volantes?|simulador(?:es)?)|controlador(?:es)? (?:playstation|ps\\d|xbox|nintendo|vr)|controles?|joysticks?|racing wheels?|hotas|manetes? de potencia|quadrantes? (?:de voo|thrustmaster)|gamepads?|dualsense|dualshock|volantes?|cockpits?|pedaleiras?|arcade sticks?|simulador(?:es)?|alavancas? de cambio|flight sticks?', ['Eletrônicos']),
  r('Acessórios para games', 'Games', 'playstation vr ?2|ps vr ?2|tampas? (?:do|de|da|para) (?:console|playstation|ps\\d|xbox|nintendo)|faceplates?|oculos (?:vr|de realidade virtual)|meta quest|ps vr|playstation vr|bases? de carregamento|cart(?:ao|oes) (?:psn|playstation|xbox|nintendo|steam)|gift cards?|cartoes? presente|cartao presente|acessorios? gamer|espaco gamer', ['Eletrônicos']),
  r('Cadeiras gamer', 'Games', 'cadeiras? gamers?|cadeira gamer|gaming chairs?|cadeiras? (?:de )?gamer', ['Eletrônicos', 'Casa']),
  r('Blocos de montar', 'Brinquedos', 'brick shop|lego|blocos? de montar|duplo|playmobil|mega bloks|blocos? de construcao|kits? de montar|technic'),
  r('Bonecos e colecionáveis', 'Brinquedos', 'bonecos?|collectibles|action figures?|figuras? de acao|funko|pops?|colecionaveis|colecionavel|miniaturas?|estatuetas?|bitty pop|figures?|figurines?|replicas?|cards? colecionaveis|cartas? colecionaveis|pokemon tcg|booster', ['Games']),
  r('Bonecas', 'Brinquedos', 'bonecas?|barbie|bebes? reborn|reborn|polly|lol surprise|casinhas? de bonecas?'),
  r('Pelúcias', 'Brinquedos', 'bonecas? (?:gigantes? )?(?:de )?pelucia|pelucias?|plush|ursos? de pelucia|bichos? de pelucia|pets alive'),
  r('Jogos de tabuleiro e quebra-cabeças', 'Brinquedos', 'jogos? de tabuleiro|board games?|quebra cabecas?|puzzles?|jogos? (?:de )?cartas?|baralhos?|jogos? uno|uno (?:cartas|minimalista|flip|no mercy|attack|elite|dos|show)|cartas? uno|domino|xadrez|dama|banco imobiliario|jogos? de mesa|jogos? (?:da|de) memoria|jogos? educativos?|jogos? infantis?|jogos? de (?:raciocinio|perguntas|palavras|estrategia|festa|dados|tabuleiro|equilibrio|encaixe|montar)|bingo|jenga|cara a cara|ludo|imagem e acao|cilada|lince|pula pirata|tapa certo|candyland|hora do rush|jogo da velha'),
  r('Carrinhos e veículos', 'Brinquedos', 'mini veiculos?|veiculos? (?:vai e vem|pull back|roda livre|de friccao)|pull back|roda livre|carros? eletricos? (?:infantis?|\\d+ ?v)|carrinhos?(?! de (?:bebe|mao|compras|feira|ferramentas|limpeza))|(?:carros?|carrinhos?|veiculos?|caminhoes|caminhao|caminhonetes?|motos?|jipes?|tanques?|barcos?|lanchas?|helicopteros?) (?:de )?controle remoto|mini motos?|motocas?|motinhas?|motos? (?:infantis?|infantil|de brinquedo)|motos? eletricas? (?:infantis?|infantil|\\d+v|para criancas?)|lambretas? (?:infantis?|montessorianas?)|quadriciclos? (?:infantis?|eletricos? infantis?)|hot wheels|pistas?|veiculos? de brinquedo|carros? de controle remoto|velotrol|triciclos?|motos? eletricas? infantis?|carros? eletricos? infantis?|helicopteros?|caminhoes? de brinquedo|trens? de brinquedo'),
  r('Brinquedos', 'Brinquedos', 'computador(?:es)? didaticos?|tablets? infantis? interativos?|playsets?|brinquedos?|games hobby|hobbies|toys?|massinhas?|massas? de modelar|play ?doh|slimes?|nerf|lancador(?:es)?|pioes|piao|beyblade|kits? de ciencias?|kits? de experiencias?|instrumentos? musicais? infantis?|tatames?|piscinas? de bolinhas|bolinhas? (?:coloridas|transparentes)|playground|play baby|mordedor(?:es)?|chocalhos?|mobiles?|andador(?:es)?|cozinhas? infantis?|fantasias?|patinetes? infantis?|balancos?|escorregador(?:es)?|cama elastica|brinquedos? educativos?|montessori(?:ana|ano)?|teclas musicais|mr potato head|squishmallows?|aquaplay'),
  r('Livros', 'Livros e Papelaria', 'revistas?|ciranda cultural|livros?|livrarias?|box de livros|historias? em quadrinhos|hqs?|mangas? (?:vol|volume)|gibis?|biografias?'),
  r('Papelaria e artesanato', 'Livros e Papelaria', 'albuns?|album (?:de figurinhas|copa|oficial)|lapis(?: de cor)?|canetas?|marca textos?|marcador(?:es)?|cadernos?|agendas?|estojos?|borrachas?(?! (?:de|da) porta)|apontador(?:es)?|colas?(?: bastao)?|tesouras? escolar(?:es)?|pinceis?(?! de maquiagem)|pincel|tintas? (?:guache|acrilica|para tecido|para artesanato)|telas? para pintura|papel(?:aria)?|folhas? (?:a4|sulfite)|chamequinho|etiquetas?|post its?|blocos? de notas|fichario|pastas?(?! termic)|cartolinas?|eva|feltros?|lantejoulas?|miçangas?|micangas?|giz(?: de cera)?|aquarelas?|sketchbooks?|kits? escolar(?:es)?'),

  // Casa
  r('Sofás', 'Casa', 'sofas?|sofa cama|recamiers?|chaises?|chaise longue|sofa na caixa|modulos? de sofa'),
  r('Poltronas e puffs', 'Casa', 'apoios? (?:de|para o) pe|poltronas?|puffs?|pufes?|pufe|namoradeiras?|apoios? (?:de|para) poltrona'),
  r('Cadeiras e bancos', 'Casa', 'cadeiras?|banquetas?|bancos?(?! de supino| imobiliario)|bancos? altos?|bancos? de madeira|assentos?(?! sanitarios?)', ['Eletrônicos', 'Games']),
  r('Mesas', 'Casa', 'penteadeiras?|conjuntos? (?:de )?sala de jantar|sala de jantar|mesas?(?! digitalizadoras?)|escrivaninhas?|bancadas?|mesinhas?|mesa de jantar|aparador(?:es)?', ['Eletrônicos', 'Games']),
  r('Armários e cozinhas', 'Casa', 'armarios?|moveis|cozinhas? (?:completas?|compactas?|moduladas?|planejadas?)|cozinha completa|gabinetes? (?:de|para) (?:banheiro|cozinha|pia)|paneleiros?|balcoes|balcao|cristaleiras?|buffets?|fruteiras? de chao|closets?|guarda roupas?|roupeiros?|comodas?|criados? mudos?|gaveteiros?|sapateiras?|multiuso'),
  r('Estantes e racks', 'Casa', 'estantes?|racks?|paineis? (?:para|de) tv|painel (?:para|de) tv|home (?:suspenso|para tv)|nichos?|prateleiras?|bibliotecas?|cabideiros?'),
  r('Camas e colchões', 'Casa', 'camas?(?! elastica)|cama box|bases? (?:para )?(?:cama|box)|box (?:bau|casal|solteiro|queen|king)|beliches?|bicamas?|colchoes|colchao|cabeceiras?|bercos?|berco|minicamas?|cama montessoriana|camas? de solteiro'),
  r('Cama, mesa e banho', 'Casa', 'kits? cama (?:completa|casal|queen|king|solteiro)|apoios? de cabeceira|capas? (?:impermeave(?:l|is) )?(?:para |de )?(?:colchao|colchoes|travesseiros?|rolinho)|toalhas?|colchas?|lencois|lencol|edredons?|edredom|duvets?|cobertor(?:es)?|mantas?|travesseiros?|fronhas?|jogos? (?:de )?(?:cama|lencol|lencois|toalhas?|banho|mesa)|jogos? americanos?|cobre leitos?|cobre leito|protetor(?:es)? de colchao|saias? de cama|capas? de edredom|capa de edredom|lugares? americanos?|lugar americano|guardanapos?|caminhos? de mesa|panos? de prato|roupoes de banho|kit berco|sacos? de dormir infantil'),
  r('Decoração', 'Casa', 'posters?|posteres|baloes|balao|bexigas?|anjos?|espelheiras?|molduras?|topos? de bolo|fios? decorativos?|relogios? (?:de )?mesa|almofadas?|home decor|decor items|capas? de almofadas?|tapetes?(?! de yoga)|cortinas?|persianas?|quadros?|vasos?(?! sanitarios?)|espelhos?|porta retratos?|relogios? de parede|velas?|aromatizador(?:es)?|difusor(?:es)? de aromas?|esculturas?|enfeites?|flores? artificia(?:is|l)|plantas? artificia(?:is|l)|buques?|arranjos?|cachepots?|caixas? decorativas?|decoracao|natal|arvores? de natal|guirlandas?|bandejas? decorativas?|castical|casticais|adesivos? de parede|papel de parede|capachos?'),
  r('Iluminação', 'Casa', 'luminarias?|lustres?|pendentes?|lampadas?|abajures?|abajur|arandelas?|refletor(?:es)?|spots?|plafons?|fitas? de led|fita led|fitas? led|paineis? de led|painel de led|lanternas?|luzes? de natal|pisca pisca|cordoes? de luz|smart lamps?', ['Eletrônicos']),
  r('Panelas e frigideiras', 'Casa', 'panelas?|jogos? de panelas|conjuntos? de panelas|frigideiras?|cacarolas?|wok|caldeiroes|caldeirao|chapas? (?:de ferro|grill)|grill|grelhas?|panela de pressao|fervedor(?:es)?|cuscuzeiras?|pipoqueiras?|omeleteiras?|leiteiras?|tachos?|chaleiras?(?! eletricas?)'),
  r('Louças e servir', 'Casa', 'cremeiras?|galheteiros?|azeiteiros?|ramekins?|baldes? (?:para|de) (?:garrafas?|gelo|champanhe|vinhos?)|porta guardanapos?|suportes? (?:para|de) guardanapos?|argolas? (?:para|de) guardanapos?|porta copos?|porta talheres|porta bolos?|porta pao|porta azeites?|porta condimentos|porta ovos|porta vinhos?|porta garrafas?|porta canudos?|porta palitos?|porta queijos?|descansos? (?:de|para) panelas?|centros? de mesa|pratos?|travessas?|tigelas?|bowls?|saladeiras?|sopeiras?|ramequi(?:m|ns)|jogos? de jantar|aparelhos? de jantar|xicaras?|petisqueiras?|boleiras?|bandejas?|baixelas?|jarras?|molheiras?|manteigueiras?|acucareiros?|queijeiras?|porta frios|fruteiras?|cubas?(?: gastronorm| gn)|cuba gn|sousplats?|rechauds?|cumbucas?|tacas?(?! de campeao)|bules?|garrafas? de vinho|decanters?|bar'),
  r('Utensílios de cozinha', 'Casa', '(?:pacotes? (?:\\d+ )?)?(?:papel|papeis|forros?) (?:manteiga )?(?:descartave(?:l|is) )?(?:para )?air ?fryer|air ?fryer paper|tapetes? culinarios?|almofadas? de silicone|embalagens? (?:a vacuo|zip)|zip bags?|assadeiras?|formas?(?: de bolo| de pudim| para)?|talher(?:es)?|faqueiros?|facas?|cutelos?|garfos?|colheres?|colher|conchas?|espatulas?|pegador(?:es)?|tabuas?|potes?|porta mantimentos|mantimentos|escorredor(?:es)?|raladores?|ralador|abridor(?:es)?|descascador(?:es)?|peneiras?|utensilios?|cortador(?:es)?(?! de cabelo| de pelos)|espremedor(?:es)? (?:de limao|de alho|manual)|amassador(?:es)?|batedor(?:es)? manual|fouet|rolos? de massa|pincel culinario|tampas?(?! (?:do|de|da|para) (?:console|playstation|ps\\d|xbox|controle|nintendo))|marmitas?|lancheiras?|porta temperos|saleiros?|moedor(?:es)? de (?:pimenta|sal)|termometros? culinarios?|funis|funil|escumadeiras?|kit churrasco|churrasco|espetos?|afiador(?:es)?|organizador(?:es)? de pia|escorredor de louca|dispenser(?:s)? de detergente'),
  r('Copos, canecas e garrafas', 'Casa', 'shakeiras?|coqueteleiras?|coolers? (?=.*\\b\\d+ ?(?:litros?|l|latas|long necks?)\\b)|copos?|canecas?|garrafas?(?! de tinta)|squeezes?|growlers?|cuias?|bombas? para (?:mate|chimarrao)|bomba para mate|termicos?|termicas?|quenchers?|tumblers?|pilsner glass|glass|mugs?|cantis|cantil|marmitas? termicas?|potes? termicos?|caixas? termicas?|coolers? termicos?|bolsas? termicas?|garrafoes|garrafao', ['Esportes']),
  r('Air fryers', 'Casa', 'air ?fryers?|airfryers?|fritadeiras?(?: eletricas?| sem oleo)?|fritadeira eletrica', ['Eletrônicos']),
  r('Liquidificadores e processadores', 'Casa', 'liquidificador(?:es)?|blenders?|mixers?(?! de audio)|processador(?:es)? de alimentos|mini processador(?:es)?|multiprocessador(?:es)?|batedeiras?|espremedor(?:es)?(?: de frutas| eletricos?)?|extrator(?:es)? de sucos?|centrifugas? de (?:alimentos|sucos?)|juicers?|nutribullet|picador(?:es)?|mixer|kitchen express|copos? de mistura|copo liquidificador', ['Eletrônicos']),
  r('Cafeteiras', 'Casa', 'cafeteiras?|maquinas? de cafe|espresso|expresso|chaleiras? eletricas?|moedor(?:es)? de cafe|capsulas? de cafe|dolce gusto|nespresso|tres coracoes|maquinas? de cappuccino|cafe(?:s)? (?:em graos|moido|capsula)', ['Eletrônicos']),
  r('Micro-ondas', 'Casa', 'micro ?ondas|microondas', ['Eletrônicos']),
  r('Fogões, fornos e cooktops', 'Casa', 'fogoes|fogao|cooktops?|fornos?(?: eletricos?| de embutir| a gas)?|coifas?|depurador(?:es)?|churrasqueiras?(?: eletricas?)?|grills? eletricos?|sanduicheiras?|torradeiras?|panelas? eletricas?|panela eletrica|panelas? de arroz|crock pot|grill eletrico|maquinas? de waffle|waffle makers?|waffleiras?', ['Eletrônicos']),
  r('Geladeiras e freezers', 'Casa', 'geladeiras?|refrigerador(?:es)?|freezers?|frigobares?|frigobar|adegas?|french door|side by side|cervejeiras?|expositor(?:es)? refrigerados?|bebedouros?(?!.*\\b(?:pets?|caes|cachorros?|gatos?)\\b)|purificador(?:es)? de agua|filtros? de agua|refis? (?:de|para) (?:filtro|purificador)|refil (?:de|para) (?:filtro|purificador)', ['Eletrônicos']),
  r('Máquinas de lavar', 'Casa', 'lg styler|styler (?:espelhado|com vapor)|maquinas? de lavar|lavadoras?(?! de alta pressao| alta pressao)|lava e seca|lavadora e secadora|secadoras?(?! de cabelo)|tanquinhos?|centrifugas? de roupas?', ['Eletrônicos']),
  r('Lava-louças', 'Casa', 'lava loucas?|lava louca|lavadoras? de loucas?|dishwashers?', ['Eletrônicos']),
  r('Lavadoras de alta pressão', 'Casa', 'lavadoras? de alta pressao|lavadora alta pressao|lavadoras? alta pressao|lavajatos?|lava jatos?|hidrolavadoras?', ['Eletrônicos']),
  r('Ar-condicionado', 'Casa', 'ar condicionados?|ar condicionado|condicionador(?:es)? de ar|ar split|split (?:hi wall|inverter|piso teto|cassete)|climatizador(?:es)?|aquecedor(?:es)?(?! de agua)|desumidificador(?:es)?|umidificador(?:es)?|purificador(?:es)? de ar', ['Eletrônicos']),
  r('Ventiladores', 'Casa', 'cortinas? de ar|ventilador(?:es)?|ventilador de teto|circulador(?:es)?(?: de ar)?|fans? de teto|ceiling fans?|torres? de ventilacao|exaustor(?:es)?', ['Eletrônicos']),
  r('Aspiradores e limpeza', 'Casa', 'escovas? (?:para |de )?(?:vaso sanitario|sanitarias?)|gel adesivo sanitario|adesivos? sanitarios?|aspirador(?:es)?|robos? aspirador(?:es)?|robo aspirador|vassouras?(?: eletricas?)?|enceradeiras?|mops?|limpadoras?|vaporizador(?:es)?|ferros? de passar|ferro a vapor|passadeiras?|steamers?|limpeza|limpador(?:es)?|panos? de limpeza|rodos?|baldes?|esfregoes|esponjas?|detergentes?|desinfetantes?|sabao|sabão|amaciantes?|lustra moveis|multiuso easy clean|easy clean', ['Eletrônicos']),
  r('Organização', 'Casa', 'colmeias? organizadoras?|barras? magneticas?|carrinhos? (?:de )?(?:cozinha|bar|organizador(?:es)?|auxiliar(?:es)?|de cha|de servir)|lixeiras?|cestos?|organizador(?:es)?|caixas? organizadoras?|cabides?|varais?|varal|porta (?:toalhas?|papel|escova|sabonete|shampoo|controle|objetos|joias)|dispensers?|saboneteiras?|kits? (?:de )?banheiro|cestas?|caixas? (?:de|para) armazenamento|sacos? a vacuo|ganchos?|cabideiro|porta trecos|carrinhos? (?:de feira|multiuso|de compras)|caixas? plasticas?'),
  r('Ferramentas', 'Ferramentas e Construção', 'bombas? de vacuo|lavadoras? de pecas|secador(?:es)? de ar comprimido|refis? (?:para )?secador(?:es)? de ar comprimido|bancadas? (?:mecanicas?|de trabalho|de ferramentas)|cameras? (?:de )?inspecao|boroscopios?|pistolas? aplicadoras?|cabos? articulados?|forcados?|crimpadoras?|crimpadeiras?|pastas? (?:cobreada|de solda|anti ?engripante)|fluidos? de corte|relogios? apalpador(?:es)?|aneis padrao|anel padrao|botas? (?:de )?pvc|botas? (?:com )?biqueira|botas? de seguranca|oculos (?:ampla visao|de seguranca)|carros? plataforma|carrinhos? (?:plataforma|de carga|hidraulicos?)|(?:carregador(?:es)?|baterias?)(?: de baterias?)?(?=.*\\b(?:li ion|para ferramentas?|greenlee|makita|dewalt|bosch|milwaukee|ridgid|tssaper)\\b)|ferramentas?|furadeiras?|parafusadeiras?|serras?|serra (?:circular|tico tico|marmore)|esmerilhadeiras?|lixadeiras?|retificadeiras?|tupias?|plainas?|chaves?(?! (?:luz|seletora|de ignicao|liga desliga))|jogos? de (?:chaves|soquetes|bits|brocas|ferramentas)|alicates?|martelos?|marretas?|trenas?|niveis|nivel(?: a laser)?|micrometros?|paquimetros?|calibrador(?:es)?|calibres?|relogios? comparador(?:es)?|comparador(?:es)?|medidor(?:es)?|multimetros?|alicates? amperimetros?|amperimetros?|fasimetros?|megometros?|terrometros?|termometros?(?! culinarios?)|termo higrometros?|higrometros?|luximetros?|tacometros?|decibelimetros?|torquimetros?|maletas? de ferramentas|caixas? de ferramentas|brocas?|fresas?|discos? (?:de corte|de desbaste|diamantados?|flap)|compressor(?:es)?(?! de geladeira| para geladeira| rotativo| de ar condicionado)|soldas?|maquinas? de solda|macacos?(?: hidraulicos?| jacare)?|morsas?|tornos?|esquadros?|graminhos?|blocos? padrao|rebitador(?:es)?|grampeador(?:es)?|pistolas? (?:de cola|de pintura|de calor|de ar)|soprador(?:es)?|lupas?|pincas?|estiletes?|formoes|formao|limas?|serrotes?|espatulas? de pintura|desempenadeiras?|colher de pedreiro|betoneiras?|gerador(?:es)?|motosserras?|rocadeiras?|cortador(?:es)? de grama|aparador(?:es)? de grama|aparador de grama|abracadeiras?|parafusos?|porcas?|arruelas?|buchas?|pregos?|tachas?|rebites?|aplicador(?:es)?|data loggers?|endoscopios?|detector(?:es)?|osciloscopios?|alicate|testador(?:es)?|epis?|botinas? de seguranca|luvas? de seguranca|oculos de protecao|capacetes? de seguranca|protetor(?:es)? auricular(?:es)?|mascaras? de protecao|respirador(?:es)?|lixas?|mantas? abrasivas?|rodas? (?:abrasivas?|de lixa)|politriz(?:es)?|talhas?|bits|pontas? (?:conicas?|de solda)|malhas? para desoldar|corta vergalhao|facoes|facao'),
  r('Construção e reforma', 'Ferramentas e Construção', 'esmaltes? (?:sinteticos?|cor protecao|base agua|epoxi)|suvinil|tintas? acrilicas? (?=.*\\b\\d+(?:[ ,.]\\d+)? ?(?:l|litros?|kg|galao|lata)\\b)|papel(?:ao)? (?:kraft )?(?:de|para) piso|luvas? de correr|spas? inflave(?:l|is)|algicidas?|cones? (?:refletivos?|de sinalizacao)|porcelanatos?|renovation construction|carpentry|materiais de construcao|pisos?|revestimentos?|azulejos?|tintas?(?! para impressora| guache| acrilica| para tecido| para artesanato)|verniz(?:es)?|selador(?:es)?|massas? (?:corrida|acrilica|plastica)|argamassas?|rejuntes?|cimentos?|cubas?(?! gastronorm| gn)|torneiras?|misturador(?:es)?|chuveiros?|duchas?|vasos? sanitarios?|bacias? sanitarias?|assentos? sanitarios?|assento sanitario|pias?|registros?|valvulas?|tubos?|conexoes|joelhos? (?:pvc|de)|canos?|mangueiras?|portas?(?! (?:retratos?|cartoes|cartao|documentos|moedas|chaves|toalhas?|papel|escova|sabonete|shampoo|controle|objetos|joias|trecos|frios|temperos|mantimentos|notebook))|janelas?|fechaduras?|macanetas?|dobradicas?|ralos?|caixas? d agua|caixa dagua|telhas?|tijolos?|interruptor(?:es)?|tomadas?(?! inteligentes?)|disjuntor(?:es)?|quadros? de distribuicao|fios? eletricos?|fios?|cabos? eletricos?|eletrodutos?|silicones?|durepoxi|vedacao|vedantes?|veda rosca|impermeabilizantes?|adesivos? (?:epoxi|instantaneo|de contato)|colas? (?:de contato|instantanea|epoxi|pu)|lonas?|guarda sol|ombrelones?|piscinas?(?! de bolinhas)|bombas?(?: d agua| de agua| submersas?| centrifugas?)?|aquecedor(?:es)? de agua|boiler|caixas? de gordura|calhas?|grelhas? de piso|kit (?:hidraulico|eletrico)|sifoes|sifao|engates? flexiveis?|reparos? para (?:valvula|registro)|metais sanitarios|acabamentos? (?:de registro|para registro)'),
  r('Pets', 'Casa', 'pets?(?! alive)|pet shop|(?:para|p) (?:caes|cachorros?|gatos?|pets?)|(?:caes|cachorros?|gatos?) (?:adultos?|filhotes?|castrados?)|camas? (?:pet|para (?:cachorro|gato|caes))|comedouros?|bebedouros? (?:pet|para (?:caes|gatos))|racoes?|racao|coleiras?|guias? para (?:caes|cachorro)|peitorais? (?:pet|para cachorro)|arranhador(?:es)?|caixas? de transporte|areia sanitaria|tapetes? higienicos?|petiscos? (?:para|pet)|brinquedos? (?:pet|para (?:cachorro|gato))|casinhas? (?:de cachorro|pet)|aquarios?|passaros?|gaiolas?'),
  r('Jardim', 'Casa', 'pulverizador(?:es)?|enxadas?|ancinhos?|cavadeiras?|jardim|jardinagem|regador(?:es)?|vasos? (?:de planta|para plantas)|terra vegetal|substratos?|adubos?|fertilizantes?|sementes?|mudas?|tesouras? de poda|irrigacao|aspersor(?:es)?|mangueiras? de jardim|plantas? naturais?|piscinas? de jardim'),
  r('Bebidas', 'Alimentos e Bebidas', 'bebidas?|beverages|vinhos?|cervejas?|espumantes?|champagnes?|proseccos?|whisky|whiskies|vodkas?|gin|rum|tequilas?|cachacas?|licor(?:es)?|destilados?|sucos?|refrigerantes?|energeticos?|isotonicos?|aguas? (?:mineral|com gas|de coco|tonica)|kombuchas?'),
  r('Alimentos', 'Alimentos e Bebidas', 'barras? (?:de )?(?:chocolate|cereal|cereais|proteina)|barras? proteicas?|iscas? de (?:frango|figado|carne|peixe)|files? de (?:salmao|peixe|frango|tilapia|merluza|costela|peito)|valda|pastilhas? (?:de )?garganta|sorvetes?|picoles?|food|alimentos?|alimentacao|feijao|arroz|graos?|lentilhas?|grao de bico|chas?|aguas? (?:mineral|com gas|de coco)|azeites?|oleos? de (?:soja|girassol|coco)|vinagres?|molhos?|biscoitos?|bolachas?|chocolates?|bombo(?:m|ns)|doces?|snacks?|salgadinhos?|temperos?|refeicoes?|vapza|cuscuz|milho|batatas?|quinoa|paes|pao|massas? (?:linguine|spaghetti|penne|fusilli|tagliatelle|stelline|integral|de lasanha)|massa|macarrao|geleias?|mel|tomates? pelados?|polpas? de tomate|atum|sardinhas?|frango|carnes?|queijos?|leites?|cafe|canjicas?|granolas?|aveias?|castanhas?|amendoi(?:m|ns)|nozes|frutas? secas?|cestas? de natal|panetones?|kit (?:fim de semana|emergencia|alimentacao|quebra gelo)|delverde|chiaverini|olica'),

  // Beleza
  r('Perfumes', 'Beleza', 'perfumes?|eau de (?:parfum|toilette|cologne)|edp|edt|colonias?|body splash|body mist|deo colonias?|deo colonia|fragrancias?|parfum|insp|extrait|elixir de perfume'),
  r('Maquiagem', 'Beleza', '(?:canetas?|lapis) delineador(?:es|as?)?|delineadoras?|bases? bb|lip oils?|esponjas? (?:de |para )?maquiagem|maquiagem brinquedo|maquiagem para meninas|pinceis?(?: profissionais)? (?:de |para )?(?:maquiagem|labios|po|blush|esfumar|sombra|olhos|rosto)|pincel para (?:labios|po|esfumar|blush|sombra)|apontador(?:es)? (?:duplo )?para lapis cosmeticos?|maquiagens?|maquiagem|batons?|bases? (?:liquidas?|compactas?|de maquiagem|matte|facial|mineral|stick)|base liquida|rimel|mascaras? de cilios|mascara para cilios|delineador(?:es)?|sombras?|blush|corretivos?|po (?:compacto|facial|solto)|primers?|paletas? (?:de )?(?:sombras?|maquiagem|contorno)|esmaltes?|gloss|lip ?gloss|(?:pinceis|pincel) de maquiagem|lapis (?:de olho|de boca|para olhos|labial)|iluminador(?:es)?(?! de led)|bronzer|contorno|cilios postic|esponjas? de maquiagem|demaquilantes?|removedor(?:es)? de esmalte|kits? de maquiagem|labial|tint|lip tint'),
  r('Cuidados com a pele', 'Beleza', 'cremes?(?! dental| de pentear)|hidratantes?|locoes|locao|protetor(?:es)? solar(?:es)?|protetor solar|filtro solar|bloqueador solar|autobronzeador(?:es)?|bronzeador(?:es)?|sabonetes?|serums?|seruns|serum|tonicos?(?! capilar)|esfoliantes?|mascaras? faciais?|gel(?:es)? de limpeza|agua micelar|oleos? corporais?|manteigas? corporais?|antissinais|vitamina c|acido hialuronico|acido (?:glicolico|salicilico|tranexamico)|niacinamida|retinol|skin ?care|skincare|cuidados? (?:com a pele|faciais?)|limpeza facial|pos sol|repelentes?|gel (?:facial|hidratante)|cicatricure|nivea|neutrogena|sallve|la roche posay|cerave|bepantol|hipoglos|pomadas?|talcos?'),
  r('Cabelos', 'Beleza', 'kits? (?:de )?nutricao(?: profunda)?|mel capilar|shampoos?|xampus?|condicionador(?:es)?(?! de ar)|mascaras? (?:capilar(?:es)?|de hidratacao|de tratamento)|cremes? de pentear|creme para pentear|leave ins?|finalizador(?:es)?|tinturas?|coloracao|coloracoes|oleos? capilar(?:es)?|elixir(?:es)? de oleos|ampolas?|tonicos? capilar(?:es)?|escovas? (?:de cabelo|alisadoras?|secadoras?|rotativas?|modeladoras?|para cabelo|raquete)|pranchas?(?! de surf| de natacao| de bodyboard)|chapinhas?|modelador(?:es)? de cachos|babyliss|secador(?:es)?(?: de cabelo)?|difusor(?:es)?(?! de aromas?)|cabelos?|capilar(?:es)?|stylers?|pentes?|progressivas?|queratina|be emotion|kerastase|loreal professionnel|wella|truss|cachos'),
  r('Desodorantes', 'Beleza', 'desodorantes?|antitranspirantes?|deo (?:aerosol|roll on|stick|creme)'),
  r('Barbear e depilação', 'Beleza', 'ceras? (?:depilatorias?|quentes?|frias?|para depilacao|micro ?ondas|roll on)|barbeador(?:es)?|aparador(?:es)? (?:de pelos|de barba|multifuncional|nasal)|aparador(?:es)?(?! de grama)|laminas? de barbear|aparelhos? de barbear|depilador(?:es)?|depilacao|ceras? depilatorias?|espumas? de barbear|gel de barbear|pos barba|balm|oleos? para barba|cuidados? com a barba|maquinas? de cortar cabelo|maquina de corte|cortador(?:es)? de cabelo|cortador(?:es)? de pelos|clippers?|trimmers?|navalhas?|gillette|mach3'),
  r('Higiene pessoal', 'Beleza', 'pastas? de dentes?|chupetas?|mamadeiras?|alcool (?:em gel|70|gel)|lencos? de papel|escovas? (?:de dentes?|dentais?|dental|eletricas?)|escova de dente|cremes? dentais?|creme dental|gel dental|fio dental|fios? dentais?|enxaguantes? bucais?|enxaguante|absorventes?|fraldas?|lencos? umedecidos?|cotonetes?|hastes? flexiveis?|algodao|higiene|intimo|sabonetes? intimos?|papel higienico|preservativos?|lubrificantes? intimos?|coletor(?:es)? menstrua(?:is|l)|irrigador(?:es)? oral|kit (?:de )?higiene'),
  r('Suplementos', 'Beleza', 'suplementos?|supplements|vitaminas?(?! c)|polivitaminicos?|multivitaminicos?|colagenos?|colageno|omega 3|whey(?: protein)?|creatina|proteinas?|probioticos?|totavit|peptan|pre treinos?|bcaa|glutamina|termogenicos?|albumina|hipercaloricos?', ['Esportes']),
  r('Saúde e bem-estar', 'Beleza', 'assentos? massageador(?:es)?|medicamentos?|medicines|pharmacy|farmacia|health wellbeing|remedios?|comprimidos?|capsulas?(?! de cafe)|caps|xaropes?|analgesicos?|antialergicos?|anti inflamatorios?|dipirona|paracetamol|ibuprofeno|advil|dorflex|termometros? (?:clinicos?|corporal|de testa|de ouvido|auricular|infantil|para febre)|termometros? digita(?:l|is) (?:clinicos?|g tech|incoterm|omron|multilaser|de testa|infantil|de ouvido)|oximetros?|inalador(?:es)?|nebulizador(?:es)?|curativos?|esparadrapos?|gazes?|ataduras?|bandage(?:m|ns)|aparelhos? de pressao|medidor(?:es)? de pressao|monitor(?:es)? de pressao|glicosimetros?|tiras? (?:reagentes?|de glicose)|testes? de (?:gravidez|covid|ovulacao)|gel ginecologico|pomada|sachets?|sache|efervescentes?|gotas|spray nasal|soro fisiologico|massageador(?:es)?|poltronas? de massagem|almofadas? massageadoras?|termica (?:gel|bolsa)|bolsas? de (?:gel|agua quente)|mg\\b.*\\b(?:comprimidos?|capsulas?)|disfor'),
  r('Kits de beleza', 'Beleza', 'estojos? com \\d+ perfumes?|kits? (?:de )?(?:beleza|presente|skincare|cuidados)|necessaire de beleza|estojos? (?:de )?(?:perfume|maquiagem|presente)'),

  // Esportes
  r('Bolas', 'Esportes', 'bolas?(?! suica| de pilates)|balls?|bolas? de futebol|bola de futebol'),
  r('Bicicletas e acessórios', 'Esportes', 'lanternas? de (?:bike|bicicleta)|bicicletas?(?! ergometricas?)|bikes?|bmx|mountain bikes?|mtb|aro \\d{2}|pneus?(?: de bicicleta)?|camaras? de ar|seli(?:m|ns)|pedal|pedais|guidoes|guidao|bombas? de ar|bomba de encher|ciclismo|ciclocomputador(?:es)?|cadeados? de bicicleta|(?:farol|farois) de bicicleta|bagageiros?|garupas?|cestinhas? de bicicleta'),
  r('Musculação e fitness', 'Esportes', 'bolas? (?:de )?(?:ginastica|overball)|overball|tornozeleiras? (?:de )?peso|cintos? (?:de )?musculacao|bancos? (?:reto|regulavel|inclinado)|halteres?|halter|anilhas?|kettlebells?|barras?(?: de musculacao| olimpicas?| de pull up)?|caneleiras? de peso|caneleira de peso|elasticos?|faixas? elasticas?|mini bands?|colchonetes?|tapetes? de yoga|yoga mats?|mats? de yoga|yoga|pilates|esteiras?(?: ergometricas?| eletricas?)?|bicicletas? ergometricas?|ergometricas?|eliptico|elipticos|transport|steps?|cordas? de pular|corda naval|bancos? de supino|supino|estac(?:ao|oes) de musculacao|abdominal|abdominais|rolos? de espuma|rolo de liberacao|bolas? suicas?|bola suica|bola de pilates|hand ?grips?|munhequeiras?|cintos? de musculacao|luvas? de musculacao|luvas? de academia|crossfit|b crossfit|wall ball|medicine ball|slam ball|power bags?|fitness|academia|treino funcional|plataformas? vibratorias?|trampoli(?:m|ns)|jump (?:fit|trampolim)'),
  r('Lutas', 'Esportes', 'luvas? de (?:boxe|muay thai|muay thay|mma|luta)|luva de boxe|bandage(?:m|ns) (?:de boxe|para lutas?)|protetor(?:es)? bucal(?:is)?|protetor bucal|sacos? de pancada|saco de pancadas|aparador(?:es)? de chute|manoplas?|kimonos? de (?:judo|jiu jitsu|karate)|faixas? de (?:judo|jiu jitsu|karate)|bocal|boxe|muay thai|jiu jitsu|judo|karate|taekwondo|mma'),
  r('Proteção esportiva', 'Esportes', 'caneleiras?|joelheiras?|cotoveleiras?|tornozeleiras? (?:de compressao|esportivas?|elasticas?|neoprene|ajustave(?:l|is)|de cadarco|poliamida)|estabilizador(?:es)? de (?:tornozelo|joelho|punho)|munhequeira|bandage(?:m|ns) (?:elasticas?|adesivas?|neuromusculares?)|bandagem elastica|kinesio|luvas? de goleiro|luva de goleiro|luvas?(?! de (?:inverno|la|couro|seguranca))|capacetes?(?! de seguranca)|protetor(?:es)? (?:de canela|de tornozelo)|coquilhas?|ombreiras?'),
  r('Raquetes e acessórios', 'Esportes', 'munhequeiras? (?:de )?(?:tennis|tenis)|tiebands?|raquetes?|rackets?|bolinhas? de tenis|petecas?|badminton|beach tennis|padel|squash|tenis de mesa|ping pong|mesas? de ping pong|redes? de tenis|overgrips?|grips? para raquete|cordas? para raquete'),
  r('Natação', 'Esportes', 'oculos (?:de )?natacao|oculos de natacao|toucas? de natacao|touca de natacao|nadadeiras?|pranchas? de natacao|pullbuoy|pull buoy|snorkel|mascaras? de mergulho|mergulho|natacao|boias?|coletes? salva vidas|colete salva vidas|surf|pranchas? de (?:surf|bodyboard)|bodyboard|stand up paddle|sup'),
  r('Camping e aventura', 'Esportes', 'barracas?|camping adventure|sacos? de dormir|isolantes? termicos?|colchoes? infla(?:veis|vel)|colchao inflavel|redes? de (?:dormir|descanso)|fogareiros?|camping|trilha|trekking|bast(?:ao|oes) de caminhada|canivetes?|facas? de (?:caca|sobrevivencia)|lanternas? de cabeca|headlamps?|mochilas? cargueiras?|cadeiras? de praia|cadeira de praia|guarda sol de praia|pesca|varas? de pesca|molinetes?|carretilhas?|iscas?|anzois|binoculos?|bussolas?|kit sobrevivencia'),
  r('Skates e patins', 'Esportes', 'skates?|patins|patinetes?(?! infantis?)|longboards?|hoverboards?|scooters?|rodas? de skate|shapes? de skate|patinete eletrico'),
  r('Futebol e esportes coletivos', 'Esportes', 'bombas? (?:para |de )?encher|bombas? dupla acao|redes? de gol|traves?|apitos?|coletes? de treino|cones? de treino|cones?|bracadeiras? de capitao|kit treino|marcador(?:es)? de campo|escadas? de agilidade|chapeuzinhos?|placar(?:es)?|cestas? de basquete|tabelas? de basquete|redes? de volei|bombas? de encher bola|futebol|futsal|volei|basquete|handebol', ['Moda']),
  r('Troféus e medalhas', 'Esportes', 'trofeus?|trofeu|medalhas?|taças? de campeao|tacas? de campeao|placas? de homenagem|estatuetas? (?:chuteira|bola|futebol)'),
  r('Peças e acessórios para moto', 'Automotivo', 'baterias? (?:de )?motos?|baterias? (?:pioneiro|motobatt)|pneus? (?:de )?motos?|motos?|motocicletas?|capacetes? (?:de moto|fechados?|abertos?|articulados?|escamoteaveis?|off road|ls2|norisk|pro tork|bieffe|mt)|capacete (?:ls2|norisk|pro tork|bieffe|mt|kraft|peels|asx)|kit relacao|relacao (?:cb|cg|titan|fan|xre|bros)|pastilhas? de freio|pastilha freio|lonas? de freio|lona freio|discos? de freio|manetes?|retrovisor(?:es)?|guidoes? de moto|punhos?|baus? de moto|bau|bauletos?|antena corta pipa|protetor(?:es)? de carter|protetor de motor|slider|cavaletes?|stop freio|carenage(?:m|ns)|paralamas?|piscas?|lanterna traseira|(?:farol|farois) de moto|velas? de ignicao|corrente de transmissao|coroa e pinhao|pinhao|coroas?|cabos? de (?:embreagem|acelerador|velocimetro)|embreage(?:m|ns)|amortecedor(?:es)?|escapamentos?|ponteiras?|pneus? de moto|camara de ar moto|oleo (?:de motor|para motor|2t|4t)|lubrificantes? de corrente|capas? para moto|jaquetas? motociclista|luvas? de moto|botas? de motociclista|cg 1\\d0|titan 1\\d0|cb 300|xre|bros 1\\d0|biz 1\\d0|pop 1\\d0|fazer 250|factor|burgman|twister|zouil|cbx|kyt|bombas? de combustivel|bomba combustivel|refil bomba'),
  r('Peças automotivas', 'Automotivo', 'pneus? (?:[a-z0-9]+ ){0,6}?\\d{3} ?\\d{2} ?z?r ?\\d{2}|protetor(?:es)? solar(?:es)? (?:retratil|retrateis|para carro|automotivo|de janela|veicular)|purificador(?:es)? de ar (?:para )?(?:carro|automotivo|veicular)|automotiv[oa]s?|carros?(?! de controle| eletricos? infantis?)|veiculos?(?! de brinquedo)|limitador(?:es)? de porta|adesivos? (?:do capo|automotivos?|de carro)|para choques?|para choque|retrovisor(?:es)? (?:de carro|automotivo)|tapetes? automotivos?|capas? (?:de banco|para banco)|som automotivo|centrais? multimidia|central multimidia|multimidia automotiva|alto falantes? automotivos?|pneus? (?:aro|de carro)|calotas?|rodas? de liga|baterias? automotivas?|palhetas?|limpador(?:es)? de para brisa|aromatizantes? de carro|compressor(?:es)? de ar portateis?|carregador(?:es)? veicular(?:es)?|suportes? veicular(?:es)?|cameras? de re|sensor(?:es)? de estacionamento|engates?|racks? de teto|bagageiros? de teto|macacos? de carro|cabos? de bateria|kit (?:gnv|xenon|led farol)|lampadas? (?:automotivas?|de farol)|(?:farol|farois)|lanternas? (?:traseiras?|automotivas?)|troller|courier|gol|palio|uno mille|celta|corsa|fiesta|ka|onix|hb20|civic|corolla'),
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
export function typeInText(text: string, skip?: (rule: Rule) => boolean): Rule | null {
  const n = normalizeTaxonomyText(text);
  if (!n) return null;
  let best: { rule: Rule; index: number; length: number } | null = null;
  for (const rule of TYPE_RULES) {
    if (skip?.(rule)) continue;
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

// Parts for TVs, monitors, audio and computers are electronics repairs; appliance parts stay in Casa.
const APPLIANCE_WORDS = /\b(?:ar condicionado|condensadora|evaporadora|lavadoras?|lava e seca|lava loucas|refrigerador(?:es)?|geladeiras?|freezers?|micro ondas|microondas|fornos?|fogao|fogoes|cooktops?|secadoras?|aspirador(?:es)?|purificador(?:es)?|ventilador(?:es)?|eletrodomesticos?|maquinas? de lavar|climatizador(?:es)?|adegas?|bebedouros?)\b/;
const ELECTRONIC_WORDS = /\b(?:tv|tvs|televisor(?:es)?|televisao|monitor(?:es)?|soundbars?|sound bar|mini ?system|micro ?system|caixas? (?:de )?som|home theater|audio|informatica|notebooks?|all in one|projetor(?:es)?|celular(?:es)?|smartphones?|blu ray|dvd|telas? de cristal liquido|reguas? de led)\b/;
function partRule(title: string, categories: string[]) {
  const t = normalizeTaxonomyText(title);
  const c = categories.join(' | ');
  const electronic = !APPLIANCE_WORDS.test(t) && (ELECTRONIC_WORDS.test(t) || (!APPLIANCE_WORDS.test(c) && ELECTRONIC_WORDS.test(c)));
  return ruleByName.get(electronic ? 'Peças e reparos' : 'Peças de reposição') ?? null;
}

// "Jogo" is a video game only with a platform in the title or the store's category; otherwise it is a
// board/card game, a set (jogo de facas, jogo americano) or whatever the rest of the title names.
const VIDEO_GAME_EVIDENCE = /\b(?:ps[1-5]|ps vita|playstation|xbox|nintendo|switch|ns2|nsw|pc|steam|midia (?:fisica|digital)|video ?games?|consoles?|games? (?:pc|digital))\b/;
// Toy stores' "jogo" (Jogo Jenga, Jogo Olho Mágico da Barbie) is a table/party game for children.
const TOY_CATEGORY = /\b(?:games hobby|brinquedos?|toys?|jogos? e brinquedos)\b/;

// A part or accessory named first and then the appliance it fits (Filtro de água Refrigerador LG, Lâmina
// para Immersion Blender, Membrana Microondas): the product is the part, not the appliance or the shelf.
const PART_NOUN = /^(?:kit |par de |jogo de |conjunto de )?(?:\d+ )?(?:kits? (?:de )?reposicao(?: para)?|canoplas?|suportes? de pas|acessorios? antiderrapantes?|pilao(?: de alimentos)?|prateleiras?|gavetas?|filtros?|reservatorios?|puxador(?:es)?|calcos?|botao|botoes|botoes|painel digital|membranas?|magnetron|trincos?|travas?|tampas?|laminas?|motor(?:es)?|batedor(?:es)?|hastes?|bracadeiras?|refis?|refil|panos?|mops?|escovas? (?:laterais?|central|rolo)|rodizios?|borrachas?|vedacoes|mangueiras?|resistencias?|sensor(?:es)?|termostatos?|cestos?|cabides?|lampadas?|dobradicas?|macanetas?|aneis de vedacao|anel de vedacao|protetor(?:es)? labia(?:l|is)|carregador(?:es)?|controles? de parede|copos?|jarras?)\b/;
const PART_FITS = /\b(?:refrigerador(?:es)?|geladeiras?|freezers?|lavadoras?(?! de alta pressao)|lava e seca|maquinas? de lavar|micro ?ondas|aspirador(?:es)?|robos? aspirador(?:es)?|liquidificador(?:es)?|immersion blender|portable blender|nutribullet|magic bullet|kitchen express|ventilador(?:es)?(?: de teto)?|ar condicionado|fogao|fogoes|cooktops?|panelas? de pressao|panelas? eletricas?|styler|air ?fryers?|cafeteiras?|purificador(?:es)?|bebedouros?|lava loucas|secadoras?|batedeiras?|exaustor(?:es)?)\b/;
const VIDEO_GAME_TYPES = new Set(['Jogos', 'Consoles']);
const CONSOLE_FIRST = /^(?:(?:sony|microsoft|novo|nova|kit|combo) )?(?:consoles?|video ?games?|playstation|ps[2-5]|xbox|nintendo|steam deck|rog ally|legion go|portal remote player)\b/;
// Toy stores sell some kinds that keep their own department; everything else they sell is a toy.
const TOY_STORE = /\b(?:toymania|candide|ri happy|pb kids)\b/;
const KEPT_AT_TOY_STORES = new Set(['Mochilas', 'Bolsas', 'Malas de viagem', 'Bolas', 'Bicicletas e acessórios', 'Skates e patins', 'Natação', 'Livros', 'Papelaria e artesanato']);
// Motorcycle shops: helmets, gloves, boots, jackets, tyres and batteries they sell are motorcycle gear.
const MOTO_STORE = /\bmotos?\b/;
const HARDWARE_KIT_CATEGORY = /\b(?:kit upgrade|kits? (?:de )?hardware)\b/;
// Pet-shop categories (Cachorro > Brinquedos, Gatos > Higiene): toys, clothes, shampoo and snacks there are pet products.
const PET_CATEGORY = /^(?:cachorros?|caes|gatos?|passaros?|peixes|outros animais|roedores|repteis)\b/;
// Stores with a narrow assortment: a title word that points to a department the store does not sell (Floratta
// "Romance" as a book, "Conjunto de brocas" as clothing) is read again within the store's own departments,
// and what still matches nothing stays in the store's main department.
type StoreProfile = { store: RegExp; home: SiteCategory; allowed: readonly SiteCategory[]; keep?: readonly string[] };
const STORE_PROFILES: readonly StoreProfile[] = [
  { store: /^loja do mecanico\b/, home: 'Ferramentas e Construção', allowed: ['Ferramentas e Construção', 'Automotivo', 'Casa'] },
  { store: /^centauro\b/, home: 'Esportes', allowed: ['Moda', 'Esportes', 'Alimentos e Bebidas'], keep: ['Suplementos', 'Desodorantes', 'Smartwatches', 'Fones de ouvido', 'Copos, canecas e garrafas', 'Cama, mesa e banho'] },
  { store: /^(?:adidas|nike|mizuno|olympikus|lauri esporte)\b/, home: 'Moda', allowed: ['Moda', 'Esportes'], keep: ['Copos, canecas e garrafas'] },
  { store: /^calvin klein\b/, home: 'Moda', allowed: ['Moda', 'Beleza'] },
  { store: /^c a\b/, home: 'Moda', allowed: ['Moda', 'Beleza'], keep: ['Pelúcias', 'Copos, canecas e garrafas', 'Cama, mesa e banho'] },
  { store: /^o ?boticario\b/, home: 'Beleza', allowed: ['Beleza'], keep: ['Bolsas', 'Livros'] },
  { store: /^tok stok\b/, home: 'Casa', allowed: ['Casa', 'Livros e Papelaria'], keep: ['Mochilas', 'Malas de viagem', 'Bolsas'] },
  { store: /^(?:kabum|gigantec)\b/, home: 'Eletrônicos', allowed: ['Eletrônicos', 'Celulares', 'Games', 'Casa', 'Brinquedos', 'Ferramentas e Construção'], keep: ['Camisetas', 'Mochilas', 'Bonés e chapéus'] },
  { store: /^brastemp\b/, home: 'Casa', allowed: ['Casa'] },
  { store: /^(?:lg|samsung|panasonic)\b/, home: 'Eletrônicos', allowed: ['Eletrônicos', 'Celulares', 'Casa'] },
  { store: /^lego\b/, home: 'Brinquedos', allowed: ['Brinquedos', 'Livros e Papelaria'], keep: ['Mochilas', 'Bolsas', 'Acessórios de moda', 'Camisetas'] },
  { store: /^stanley\b/, home: 'Casa', allowed: ['Casa', 'Esportes'] },
];
const storeProfile = (store: string) => STORE_PROFILES.find(profile => profile.store.test(store)) ?? null;
// A type is accepted in its own department, in another department it also belongs to, or when the store is known to sell it.
const profileDepartment = (profile: StoreProfile, rule: Rule): SiteCategory | null =>
  profile.allowed.includes(rule.department) || profile.keep?.includes(rule.name) ? rule.department : rule.also.find(department => profile.allowed.includes(department)) ?? null;
const profileAllows = (profile: StoreProfile, rule: Rule) => profileDepartment(profile, rule) !== null;
const toyRule = (title: string) => typeInText(title, rule => rule.department !== 'Brinquedos' && !KEPT_AT_TOY_STORES.has(rule.name));

// Title words that name the product whatever brand, subject or compatible device follows (LEGO Chaveiro, Microondas ...
// Membrana Teclado, Hot Wheels Brick Shop): checked before the partner category and the first-match rules.
const TITLE_OVERRIDES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^(?:bombas? de vacuo|lavadoras? de pecas)\b/, 'Ferramentas'],
  [/\bmembranas? (?:do |de |para )?teclado\b/, 'Peças de reposição'],
  [/^(?!.*\b(?:cameras?|filmadoras?)\b).*\bchaveiros?\b/, 'Acessórios de moda'],
  [/\bbrick shop\b/, 'Blocos de montar'],
  [/\bjogos? eletronicos?\b/, 'Jogos'],
  // Keyboard switches (Kit de Switches Ktt, switches mecânicos) are keyboard parts, not network switches.
  [/^kits? de switches\b|\bswitches? (?:mecanicos?|para teclados?)\b/, 'Teclados'],
  // Frozen or ready food sold "for the air fryer" (Lasanha Congelada Air Fryer Seara) is food, not the appliance.
  [/^(?:lasanhas?|pizzas?|nuggets?|empanados?|hamburguer(?:es)?|batatas?|salgados?|coxinhas?|steaks?|tirinhas?|iscas?|pao|paes|pratos? prontos?|refeicoes?)\b.*\bair ?fryers?\b|\bcongelad[oa]s?\b.*\bair ?fryers?\b|\bair ?fryers?\b.*\bcongelad[oa]s?\b/, 'Alimentos'],
];
// A console name followed by "para/p/compatível com" another console is an accessory for it (Virtual Boy p/ Nintendo Switch).
const FOR_CONSOLE = /\b(?:p|para|compativel com)\s+(?:nintendo switch|ps[45]|playstation|xbox)\b/;

const WIRED_ROUTER = /\b(?:routerboard|mikrotik|cloud gateway|multi wan|vpn|sfp|hex)\b/;
const WIRELESS = /\b(?:wi ?fi|wireless|sem fio|mesh|deco|dual band|tri band|802 11|antenas?|(?:ax|ac|be|n)\d{3,5})\b/;
function baseTypeRule(input: ProductTaxonomyInput): Rule | null {
  const categories = partnerCategories(input).map(normalizeTaxonomyText);
  const title = input.grouped_title || input.title || '';
  const normalizedTitle = normalizeTaxonomyText(title);
  const store = normalizeTaxonomyText(input.store || input.merchant_name || '');
  const override = TITLE_OVERRIDES.find(([pattern]) => pattern.test(normalizedTitle));
  if (override) return override[1] === 'Peças de reposição' ? partRule(title, categories) : ruleByName.get(override[1]) ?? null;
  if (categories.some(category => PET_CATEGORY.test(category))) return ruleByName.get('Pets') ?? null;
  if (categories.some(category => PART_CATEGORY.test(category))) return partRule(title, categories);
  if (categories.some(category => HARDWARE_KIT_CATEGORY.test(category))) return ruleByName.get('Kits de hardware') ?? null;
  if (PART_NOUN.test(normalizedTitle) && PART_FITS.test(normalizedTitle.replace(PART_NOUN, ''))) return partRule(title, categories);
  const videoGame = VIDEO_GAME_EVIDENCE.test(`${normalizedTitle} | ${categories.join(' | ')}`);
  const skip = videoGame ? undefined : (rule: Rule) => rule.name === 'Jogos';
  const boardGame = ruleByName.get('Jogos de tabuleiro e quebra-cabeças') ?? null;
  const toyContext = TOY_STORE.test(store) || categories.some(category => TOY_CATEGORY.test(category));
  if (toyContext && !videoGame && /\bjogos?\b/.test(normalizedTitle)) return boardGame;
  const storeRule = typeInText(store, skip);
  let rule = typeInText(title, skip)
    ?? categorySegments(input).map(segment => typeInText(segment, skip)).find(Boolean)
    // "Jogo" with nothing else to go on is a board/card game.
    ?? (!videoGame && !storeRule && /^jogos?\b/.test(normalizedTitle) ? boardGame : null)
    // Last resort: a store whose name names what it sells (livraria, ferramentas, móveis).
    ?? storeRule ?? (!videoGame && /^jogos?\b/.test(normalizedTitle) ? boardGame : null);
  if (MOTO_STORE.test(store) && rule?.department !== 'Automotivo') rule = ruleByName.get('Peças e acessórios para moto') ?? rule;
  if (toyContext && !(rule && (rule.department === 'Brinquedos' || rule.department === 'Games' || KEPT_AT_TOY_STORES.has(rule.name)))) rule = toyRule(title) ?? ruleByName.get('Brinquedos') ?? rule;
  // A sport named in a video game's title (Futebol universitário 25 - PlayStation 5) is the game's subject.
  // Gaming hardware for the platform (pedais, volantes) keeps its Games type.
  if (rule?.department === 'Esportes' && /\b(?:playstation [345]|ps[345]|xbox (?:one|series|360)|nintendo switch)\b/.test(normalizedTitle)) {
    const games = typeInText(title, candidate => candidate.department !== 'Games');
    rule = (games && games.name !== 'Consoles' ? games : ruleByName.get('Jogos')) ?? rule;
  }
  if (rule?.name === 'Consoles' && CONSOLE_FIRST.test(normalizedTitle) && FOR_CONSOLE.test(normalizedTitle)) rule = ruleByName.get('Acessórios para games') ?? rule;
  // A game title followed by its platform (Gris PlayStation 5, Nba 2k19 Nintendo Switch) is a game, not a console.
  if (rule?.name === 'Consoles' && !CONSOLE_FIRST.test(normalizedTitle) && !/\bconsoles?\b/.test(normalizedTitle)) rule = ruleByName.get('Jogos') ?? rule;
  // A router whose title shows only wired markers (MikroTik, multi-WAN, SFP) and no Wi-Fi is wired network gear.
  if (rule?.name === 'Roteadores Wi-Fi' && WIRED_ROUTER.test(normalizedTitle) && !WIRELESS.test(normalizedTitle)) rule = ruleByName.get('Cabos, switches e adaptadores') ?? rule;
  return rule?.name === 'Peças de reposição' ? partRule(title, categories) : rule;
}

/** The product's type; for a store with a narrow assortment, always a type that store sells (or none). */
export function productTypeRule(input: ProductTaxonomyInput): Rule | null {
  const rule = baseTypeRule(input);
  const profile = storeProfile(normalizeTaxonomyText(input.store || input.merchant_name || ''));
  if (!profile || !rule || profileAllows(profile, rule)) return rule;
  const title = input.grouped_title || input.title || '';
  const videoGame = VIDEO_GAME_EVIDENCE.test(`${normalizeTaxonomyText(title)} | ${partnerCategories(input).map(normalizeTaxonomyText).join(' | ')}`);
  const outside = (candidate: Rule) => !profileAllows(profile, candidate) || (!videoGame && candidate.name === 'Jogos');
  return typeInText(title, outside) ?? categorySegments(input).map(segment => typeInText(segment, outside)).find(Boolean) ?? null;
}


/** One department and one type for every product; unknown kinds become "Outros" inside the department. */
export function classifyProduct(input: ProductTaxonomyInput): { department: SiteCategory; type: string } {
  const rule = productTypeRule(input);
  const profile = storeProfile(normalizeTaxonomyText(input.store || input.merchant_name || ''));
  const stored = isDepartment(input.categoryName) ? input.categoryName : null;
  // The import's own category is a guess from the title: a narrow store accepts it only inside its departments.
  const current = stored && (!profile || profile.allowed.includes(stored)) ? stored : null;
  if (rule) {
    // The store's site category stays when the type belongs there; otherwise the type's own department.
    const department = current && (current === rule.department || rule.also.includes(current)) ? current : rule.department;
    const own = profile ? profileDepartment(profile, rule) : null;
    return { department: own && own !== rule.department ? own : department, type: rule.name };
  }
  if (profile) return { department: profile.home, type: OTHER_TYPE };
  const fromCategory = partnerCategories(input).map(value => DEPARTMENTS.find(name => normalizeTaxonomyText(name) === normalizeTaxonomyText(value))).find(Boolean);
  return { department: current ?? fromCategory ?? 'Casa', type: OTHER_TYPE };
}

/** Bump when the rules change so the scheduled healer reclassifies every record. */
export const TAXONOMY_VERSION = 8;
export const departmentTypeValue = (department: string, type: string) => `${department} > ${type}`;
/** Records written by an older writer or under older rules. */
export const OUTDATED_TAXONOMY = `NOT taxonomy_version:${TAXONOMY_VERSION}`;
export const TAXONOMY_INPUT_ATTRIBUTES = ['title', 'grouped_title', 'categoryName', 'merchant_category', 'category', 'product_type', 'category_path', 'category_name', 'merchant_category_path', 'store', 'merchant_name'] as const;

/** Index fields written next to the record; listings filter and count by them. */
export function taxonomyFields(input: ProductTaxonomyInput) {
  const { department, type } = classifyProduct(input);
  return { department, site_type: type, department_type: departmentTypeValue(department, type), taxonomy_version: TAXONOMY_VERSION, medicine: isMedicine(input) };
}
