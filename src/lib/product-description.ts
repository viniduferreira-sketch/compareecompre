import { partnerDescription } from './product-content';

/** Product-page store description: paragraphs plus "TÍTULO EM CAIXA ALTA – texto" topics, built from the partner text without adding words. */
export type DescriptionBlock = { kind: 'text'; text: string } | { kind: 'topic'; title: string; text: string };

/** Paragraphs shown before "Ver descrição completa". */
export const DESCRIPTION_SUMMARY_BLOCKS = 2;

// An all-caps title (letters, digits, ®/™ and a few joiners) starting a paragraph or sentence, followed by a dash.
const TOPIC = /(?:^|(?<=[.!?…:;]\s))([A-ZÀ-ÖØ-Þ0-9][A-ZÀ-ÖØ-Þ0-9®™©&/'’.,+ ]{0,80}?)\s+[–—-]\s+/gu;
const UPPERCASE = /[A-ZÀ-ÖØ-Þ]/gu;

function sentenceChunks(text: string) {
  return [...new Intl.Segmenter('pt-BR', { granularity: 'sentence' }).segment(text)]
    .map(({ segment }) => segment.trim()).filter(Boolean);
}

/** Restore missing feed boundaries only for sentences and heading + sentence starters. */
function readablePartnerText(raw: string) {
  return partnerDescription(raw)
    .replace(/([^\s.!?]+)([.!?])(?=[\p{Lu}])/gu, (match, word: string) =>
      /^(?:sr|sra|dr|dra|prof|av|aprox|ex|etc)$/i.test(word) ? `${match} ` : `${match}\n`)
    // E.g. "Tracao projetadaUma fina camada". Require a multiword heading and a
    // sentence starter, rather than splitting arbitrary brand/model camel case.
    .replace(/(^|\n)([\p{Lu}][\p{L}\d®™'’–-]*(?: [\p{Ll}][\p{L}\d'’–-]*){1,7})(?=(?:Uma|Um|O|A|Os|As|Com|Para|Este|Esta|Seu|Sua|Não|Nunca|Você)\s)/gu, '$1$2\n')
    .replace(/[\t ]+/g, ' ');
}

/** Split partner descriptions on existing breaks and individual sentences. */
export function descriptionParagraphs(raw: string): string[] {
  const text = readablePartnerText(raw);
  const blocks = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  return blocks.flatMap(sentenceChunks);
}

function splitTopics(paragraph: string): DescriptionBlock[] {
  const matches = [...paragraph.matchAll(TOPIC)].filter((m) => (m[1]?.match(UPPERCASE)?.length ?? 0) >= 3);
  if (!matches.length) return [{ kind: 'text', text: paragraph }];
  const blocks: DescriptionBlock[] = [];
  const first = matches[0];
  if (!first) return [{ kind: 'text', text: paragraph }];
  const intro = paragraph.slice(0, first.index).trim();
  if (intro) blocks.push({ kind: 'text', text: intro });
  matches.forEach((match, index) => {
    const title = match[1];
    if (!title) return;
    const start = match.index + match[0].length;
    const end = matches[index + 1]?.index ?? paragraph.length;
    blocks.push({ kind: 'topic', title: title.trim(), text: paragraph.slice(start, end).trim() });
  });
  return blocks;
}

export function descriptionBlocks(raw: string): DescriptionBlock[] {
  const text = readablePartnerText(raw);
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  return paragraphs.flatMap(splitTopics).flatMap<DescriptionBlock>((block) =>
    block.kind === 'text' ? sentenceChunks(block.text).map((chunk) => ({ kind: 'text' as const, text: chunk })) : [block]);
}
