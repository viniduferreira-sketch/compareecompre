import { describeFailure } from './awin-failure.mjs';

/**
 * Failures are isolated per feed. Raw errors never leave this function: a failed feed is
 * recorded with a safe reason (stage, HTTP status, network code), never URLs or keys.
 * Batches keep global numbering; up to `concurrency` batches of one feed are sent at once.
 */
export async function processFeedSequence(feeds, { read, batch, record, concurrency = 1, batchSize = 100, progress = () => {} }) {
  let batchNumber = 0, failures = 0;
  const failed = [];
  for (const feed of feeds) {
    let linhas = 0, stage = 'ao baixar ou ler o feed';
    try {
      progress({ feed: feed.nome ?? null, stage: 'baixando e lendo o feed' });
      const rows = await read(feed.url, () => { linhas++; });
      const chunks = [];
      for (let offset = 0; offset < rows.length; offset += batchSize) chunks.push([batchNumber++, rows.slice(offset, offset + batchSize)]);
      progress({ feed: feed.nome ?? null, stage: `enviando ${chunks.length} lotes` });
      let next = 0, error = null;
      await Promise.all(Array.from({ length: Math.min(concurrency, chunks.length) }, async () => {
        while (next < chunks.length && !error) {
          const [number, slice] = chunks[next++];
          try { await batch(number, slice); }
          catch (e) { error ??= { e, number }; }
        }
      }));
      if (error) { stage = `ao enviar o lote ${error.number}`; throw error.e; }
      stage = 'ao registrar o resultado do feed';
      if (feed.id) await record(feed.id, linhas, true);
    } catch (error) {
      failures++;
      const reason = `${stage}: ${describeFailure(error)}`;
      failed.push({ feed: feed.nome ?? null, reason });
      if (feed.id) await record(feed.id, linhas, false, reason).catch(() => {});
    }
  }
  return { failures, batches: batchNumber, failed };
}
