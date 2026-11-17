import { partnerDescription } from './product-content';

/** Product-page store description: paragraphs plus "TÍTULO EM CAIXA ALTA – texto" topics, built from the partner text without adding words. */
export type DescriptionBlock = { kind: 'text'; text: string } | { kind: 'topic'; title: string; text: string };

/** Paragraphs shown before "Ver descrição completa". */
export const DESCRIPTION_SUMMARY_BLOCKS = 2;

// An all-caps title (letters, digits, ®/™ and a few joiners) starting a paragraph or sentence, followed by a dash.
const TOPIC = /(?:^|(?<=[.!?…:;]\s))([A-ZÀ-ÖØ-Þ0-9][A-ZÀ-ÖØ-Þ0-9®™©&/'’.,+ ]{0,80}?)\s+[–—-]\s+/gu;
const UPPERCASE = /[A-ZÀ-ÖØ-Þ]/gu;

function sentenceChunks(text: string) {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const out: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) out.push(sentences.slice(i, i + 3).join(' ').trim());
  return out.filter(Boolean);
}

/** Split partner descriptions on \n, <br> and <p>; long single blocks are split every ~3 sentences. */
export function descriptionParagraphs(raw: string): string[] {
  const text = partnerDescription(raw);
  const blocks = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  if (blocks.length > 1) return blocks;
  return sentenceChunks(blocks[0] ?? '');
}

function splitTopics(paragraph: string): DescriptionBlock[] {
  const matches = [...paragraph.matchAll(TOPIC)].filter((m) => (m[1]?.match(UPPERCASE)?.length ?? 0) >= 3);
  if (!matches.length) return [{ kind: 'text', text: paragraph }];
  const blocks: DescriptionBlock[] = [];
  const intro = paragraph.slice(0, matches[0]!.index).trim();
  if (intro) blocks.push({ kind: 'text', text: intro });
  matches.forEach((match, index) => {
    const start = match.index! + match[0].length;
    const end = matches[index + 1]?.index ?? paragraph.length;
    blocks.push({ kind: 'topic', title: match[1]!.trim(), text: paragraph.slice(start, end).trim() });
  });
  return blocks;
}

export function descriptionBlocks(raw: string): DescriptionBlock[] {
  const text = partnerDescription(raw);
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const single = paragraphs.length === 1;
  return paragraphs.flatMap(splitTopics).flatMap((block) =>
    block.kind === 'text' && single ? sentenceChunks(block.text).map((chunk) => ({ kind: 'text' as const, text: chunk })) : [block]);
}
