import { descriptionParagraphs } from './product-description';
import type { PresentationSpec } from './product-presentation-specs';
import { dailyClosingPrices, type PricePoint } from './price-history-stats';

type InsightProduct = { title: string; store: string; source: string; description: string; price: number | null; pros: string[]; cons: string[]; qa: Array<{ pergunta: string; resposta?: string; data: string; source: string }> };
const ignored = /^(?:ean|gtin|isbn|código|codigo|marca|modelo)/i;
const priority = (name: string) => /capacidade|material|\bram\b|memória interna|armazenamento|processador|potência|quantidade de peças|idade recomendada|amortecimento|cabedal|bateria|resolução|tela/i.test(name);
const QUESTIONS: Record<string, string> = {
  Capacidade: 'Qual é a capacidade?', Material: 'Qual é o material?', Voltagem: 'Qual é a voltagem?',
  Potência: 'Qual é a potência?', 'Memória RAM': 'Quanto de memória RAM tem?',
  Armazenamento: 'Qual é o armazenamento?', 'Idade recomendada': 'Qual é a idade recomendada?',
  'Quantidade de peças': 'Quantas peças acompanham o produto?', Garantia: 'Qual é a garantia informada?',
};
export function productInsights(product: InsightProduct, specs: PresentationSpec[], typeLabel: string) {
  const facts = specs.filter(a => !ignored.test(a.name)).sort((a, b) => Number(priority(b.name)) - Number(priority(a.name)));
  const evidence = descriptionParagraphs(product.description);
  const audience = specs.find(a => /^(público|publico|idade recomendada)$/i.test(a.name));
  const use = evidence.find(p => /\b(?:indicad[oa]|ideal para|desenvolvid[oa] para|projetad[oa] para)\b/i.test(p) && p.length <= 200);
  const rawCaveat = evidence.find(p => /\b(?:não acompanha|não inclui|não é compatível|vendid[oa] separadamente|uso exclusivo|não recomendado|requer)\b/i.test(p) && p.length <= 220);
  const caveat = rawCaveat?.replace(/\s*(?:Características Técnicas|Especificações Técnicas|Dimensões:)[\s\S]*$/i, '').trim();
  const highlight = facts.find(a => priority(a.name)) ?? facts[0];
  const summary = [
    use?.replace(/^Descrição\s*/i, '') ?? (audience ? `Para quem procura ${typeLabel.toLocaleLowerCase('pt-BR')}, com público informado: ${audience.value}.` : `Opção de ${typeLabel.toLocaleLowerCase('pt-BR')} anunciada pela ${product.store}.`),
    highlight ? `Destaque da ficha: ${highlight.name.toLocaleLowerCase('pt-BR')} — ${highlight.value}.` : evidence.find(p => p.length <= 200),
    caveat,
  ].filter((value): value is string => Boolean(value)).slice(0, 3);
  const derivedPros = facts.slice(0, 3).map(a => `${a.name}: ${a.value}`);
  if (!derivedPros.length && evidence[0]) derivedPros.push(evidence[0].slice(0, 240));
  if (!derivedPros.length) derivedPros.push(`Produto anunciado: ${product.title}`);
  const missing = ['Garantia', 'Compatibilidade'].filter(name => !specs.some(a => a.name.toLowerCase() === name.toLowerCase()));
  const derivedCons = caveat ? [caveat] : missing.length ? [`${missing.join(' e ')} não informada${missing.length > 1 ? 's' : ''} na ficha recebida de ${product.store}; confirme na loja.`] : ['Nenhuma limitação explícita informada na descrição da loja. Isso não equivale a um teste de desempenho.'];
  const qa = facts.slice(0, 3).map(a => ({ pergunta: QUESTIONS[a.name] ?? `O que a ficha informa sobre ${a.name.toLocaleLowerCase('pt-BR')}?`, resposta: `${a.name}: ${a.value}. Informação ${a.derived ? 'extraída da descrição' : 'da ficha'} de ${product.store}.`, source: product.source, data: '', generated: true }));
  const fallback = [
    { pergunta: 'Qual é o produto anunciado?', resposta: product.title },
    { pergunta: 'Qual loja oferece este produto?', resposta: `Esta oferta é de ${product.store}. A compra é concluída no site da loja.` },
    { pergunta: 'A ficha técnica recebida está completa?', resposta: `Recebemos ${specs.length} campo(s) para ${product.title}. Campos ausentes não confirmam nem negam recursos; confira os detalhes na ${product.store}.` },
  ];
  for (const item of fallback) if (qa.length < 3) qa.push({ ...item, source: product.source, data: '', generated: true });
  return { summary, pros: product.pros.length ? product.pros : derivedPros, cons: product.cons.length ? product.cons : derivedCons,
    generatedPros: !product.pros.length, generatedCons: !product.cons.length,
    qa: product.qa.some(a => a.resposta?.trim()) ? product.qa.map(a => ({ ...a, generated: false })) : [...product.qa.map(a => ({ ...a, generated: false })), ...qa] };
}

/** Never claims coverage before the earliest stored observation, or extrapolates missing history. */
export function historyContext(points: PricePoint[], period: number, currentPrice: number | null, now = Date.now()) {
  const daily = dailyClosingPrices(points.filter(p => Date.parse(p.date) >= now - period * 86400000 && Date.parse(p.date) <= now));
  const first = daily[0], last = daily[daily.length - 1];
  if (!first || !last || daily.length < 2) return 'Ainda não há registros em dias diferentes neste período para comparar a evolução.';
  const days = Math.max(1, Math.ceil((now - first.ts) / 86400000));
  const prices = daily.map(p => p.price);
  const latest = currentPrice && currentPrice > 0 ? currentPrice : last.price;
  const min = Math.min(...prices), max = Math.max(...prices);
  const span = `${Math.min(period, days)} dias de registros`;
  if (max === min && latest === min) return `Preço estável nos ${span}.`;
  if (latest <= min) return `Preço atual no menor valor observado em ${span}.`;
  const percent = Math.round((latest / first.price - 1) * 100);
  return percent ? `Preço ${percent > 0 ? 'subiu' : 'caiu'} ${Math.abs(percent)}% desde o primeiro registro do período (${span}).` : `Preço atual igual ao primeiro registro; houve variações em ${span}.`;
}

/** No cross-store minimum claim unless at least two exact, available comparison offers exist. */
export function purchaseValue(price: number | null, store: string, offers: Array<{ price: number; store: string }> = []) {
  const valid = offers.filter(o => Number.isFinite(o.price) && o.price > 0);
  if (valid.length >= 2 && new Set(valid.map(o => o.store)).size >= 2) return { label: 'Menor preço encontrado entre os parceiros comparados', price: Math.min(...valid.map(o => o.price)) };
  return price && price > 0 ? { label: `Preço encontrado na ${store}`, price } : null;
}