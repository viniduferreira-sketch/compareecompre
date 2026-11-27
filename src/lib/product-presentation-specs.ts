import { partnerDescription } from './product-content';

export type PresentationSpec = { name: string; value: string; source: string; derived?: boolean };
const clean = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const FIELDS: ReadonlyArray<readonly [string, string]> = [
  ['Marca', 'marca|brand'], ['Modelo', 'modelo|model'], ['Cor', 'cor|color|colour'],
  ['Tamanho', 'tamanho|size'], ['Público', 'publico|genero|gender|audience'],
  ['Material', 'material|composicao|composition'], ['Dimensões', 'dimensoes|dimensions|medidas'],
  ['Peso', 'peso|weight'], ['Garantia', 'garantia|warranty'], ['Capacidade', 'capacidade|capacity|volume'],
  ['Altura', 'altura|height'], ['Largura', 'largura|width'], ['Profundidade', 'profundidade|depth'], ['Diâmetro', 'diametro|diameter'],
  ['Potência', 'potencia|power'], ['Voltagem', 'voltagem|tensao|voltage'],
  ['Processador', 'processador|processor|cpu'], ['Memória RAM', 'memoria ram|ram'],
  ['Armazenamento', 'armazenamento|storage|ssd|hdd'], ['Tela', 'tela|screen|display'],
  ['Resolução', 'resolucao|resolution'], ['Taxa de atualização', 'taxa de atualizacao|refresh rate'],
  ['Conectividade', 'conectividade|connectivity'], ['Bateria', 'bateria|battery'],
  ['Sistema operacional', 'sistema operacional|operating system'], ['Câmera', 'camera'],
  ['Quantidade de peças', 'quantidade de pecas|numero de pecas|pecas|piece count'],
  ['Idade recomendada', 'idade recomendada|faixa etaria|recommended age'],
  ['Compatibilidade', 'compatibilidade|compatibility'], ['Conteúdo da embalagem', 'conteudo da embalagem|itens inclusos'],
  ['Ingredientes', 'ingredientes|ingredients'], ['Informação nutricional', 'informacao nutricional'],
  ['Autor', 'autor|author'], ['Editora', 'editora|publisher'], ['Número de páginas', 'numero de paginas|paginas'],
  ['ISBN', 'isbn'], ['EAN', 'ean|gtin'], ['Código do fabricante', 'codigo do fabricante|mpn'],
];

/** Read-time enrichment only. Structured fields win; no catalog, identifiers or importer is changed. */
export function presentationSpecs(attributes: Array<{ name: string; value: string; source?: string }>, description: string, source: string): PresentationSpec[] {
  const rows: PresentationSpec[] = attributes.filter(a => a.name.trim() && a.value.trim()).map(a => ({ ...a, source: a.source ?? source }));
  const canonical = (name: string) => FIELDS.find(([, aliases]) => new RegExp(`^(?:${aliases})$`).test(clean(name)))?.[0] ?? name;
  const has = (name: string) => rows.some(a => clean(canonical(a.name)) === clean(name));
  const add = (name: string, raw: string | undefined) => {
    const value = partnerDescription(raw).replace(/\s+/g, ' ').trim();
    if (value && value.length <= 180 && !has(name)) rows.push({ name, value, source, derived: true });
  };
  const text = partnerDescription(description);
  // Explicit labelled fields, including arbitrary technical labels not in the dictionary.
  for (const line of text.split(/\n|;|\|/)) {
    const match = /^\s*[-•]?\s*([\p{L}][\p{L}\d /()-]{1,45})\s*:\s*(.{1,180})$/u.exec(line.trim());
    if (match?.[1] && match[2] && !/especifica[cç][oõ]es|caracter[ií]sticas|descri[cç][aã]o/i.test(match[1]) && !match[2].includes(':')) add(canonical(match[1]), match[2]);
  }
  const folded = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const labels = FIELDS.map(([, aliases]) => aliases).join('|');
  for (const [name, aliases] of FIELDS) {
    const match = new RegExp(`\\b(?:${aliases})\\s*[:–-]\\s*(.{1,180}?)(?=\\s+(?:${labels})\\s*[:–-]|[\\n;]|\\.(?:\\s+[a-z]|$)|$)`, 'i').exec(folded);
    // Use the original slice, not the accent-stripped copy, for displayed values.
    if (match?.[1]) {
      const start = (match.index ?? 0) + match[0].length - match[1].length;
      add(name, text.slice(start, start + match[1].length).split(/\.(?=\s+[A-ZÀ-Ü])/)[0]);
    }
  }
  const measures: ReadonlyArray<readonly [string, RegExp]> = [
    ['Capacidade', /\b(?:capacidade|volume)\s*(?:de|:|é de)?\s*(\d+(?:[.,]\d+)?\s*(?:litros?|ml|l))\b/i],
    ['Potência', /\bpot[eê]ncia\s*(?:de|:|é de)?\s*(\d+(?:[.,]\d+)?\s*(?:watts?|kw|w))\b/i],
    ['Voltagem', /\b(?:voltagem|tens[aã]o)\s*(?:de|:)?\s*(bivolt|\d{2,3}\s*v(?:olts?)?)\b/i],
    ['Peso', /\bpeso\s*(?:de|:)?\s*(\d+(?:[.,]\d+)?\s*(?:kg|gramas?|g))\b/i],
    ['Memória RAM', /\b(\d+\s*(?:gb|mb))\s*(?:de\s*)?(?:mem[oó]ria\s*)?ram\b/i],
    ['Armazenamento', /\b(?:ssd|armazenamento)\s*(?:de|:)?\s*(\d+\s*(?:gb|tb))\b/i],
    ['Bateria', /\bbateria\s*(?:de|com|:)?\s*(\d+\s*mah)\b/i],
    ['Taxa de atualização', /\b(?:taxa de atualiza[cç][aã]o|refresh rate)\s*(?:de|:)?\s*(\d+\s*hz)\b/i],
    ['Tela', /\btela\s*(?:de|com|:)?\s*(\d+(?:[.,]\d+)?\s*(?:polegadas|pol\.?|"))\b/i],
    ['Garantia', /\bgarantia\s*(?:de|:)?\s*(\d+\s*(?:meses|anos|dias))\b/i],
    ['Quantidade de peças', /\b(\d+)\s*pe[cç]as\b/i],
    ['Idade recomendada', /\b(?:a partir de|idade recomendada\s*:?)\s*(\d+\s*(?:anos|meses))\b/i],
    ['Material', /\b(?:material|composi[cç][aã]o)\s*(?:de|:)?\s*((?:\d+%\s*)?(?:algod[aã]o|poli[eé]ster|a[cç]o inoxid[aá]vel|a[cç]o inox|silicone|couro|pl[aá]stico|alum[ií]nio|madeira|vidro|cer[aâ]mica|nylon))\b/i],
    ['Cabedal', /\bcabedal\s*(?:em|de|:)?\s*((?:tecido\s*)?(?:jacquard|couro(?:\s+premium)?|mesh|malha|tecido))\b/i],
    ['Solado', /\bsolado\s*(?:em|de|:)?\s*(borracha|eva|poliuretano)\b/i],
    ['Amortecimento', /\b(?:tecnologia de amortecimento|amortecimento)\s*(?:com|:)?\s*(EVASENSE|EVA|Zoom Air|Air Max|Boost|CloudTec|React|Fresh Foam)\b/i],
    ['Conexão', /\b(?:conex[aã]o|entradas?)\s*:?\s*(USB(?:\s*(?:e|\/|,|ou)\s*(?:P2|3[,.]5\s*mm))?|Bluetooth(?:\s*\d(?:\.\d)?)?|Wi-?Fi(?:\s*\d)?)/i],
    ['Comprimento do cabo', /\bcabo\s*(?:de|com|:)?\s*(\d+(?:[.,]\d+)?\s*(?:metros?|m))\b/i],
    ['Resolução', /\b(?:resolu[cç][aã]o)\s*(?:de|:)?\s*(\d{3,4}\s*[x×]\s*\d{3,4}|4k|8k|full hd|hd)\b/i],
  ];
  for (const [name, pattern] of measures) add(name, pattern.exec(text)?.[1]);
  return rows;
}