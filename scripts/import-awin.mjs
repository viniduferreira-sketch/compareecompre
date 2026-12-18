import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openFeed, parseCsv } from './awin-feed-reader.mjs';
import { processFeedSequence } from './awin-feed-sequence.mjs';
import { describeFailure } from './awin-failure.mjs';
import { awinImages } from './awin-images.mjs';
import { repairDeadFeedImages } from './awin-page-images.mjs';
import { markMissingFeedPhotos } from './image-probe.mjs';

const endpoint = process.env.AWIN_IMPORT_ENDPOINT;
if (!endpoint || new URL(endpoint).protocol !== 'https:') throw new Error('Configure AWIN_IMPORT_ENDPOINT with the published import endpoint.');
const id = process.env.AWIN_IMPORT_ID || undefined;
const audience = 'compareecompre-awin-import';
// The final-status step reads this file. If the process dies without reaching a catch
// (out of memory, killed by GitHub), the last stage written here becomes the history reason.
const progressFile = join(tmpdir(), 'awin-import-progress.json');
let current = { stage: 'iniciando a importação', feed: null };
function progress(update) {
  current = { ...current, ...update };
  try { writeFileSync(progressFile, JSON.stringify(current)); } catch { /* diagnostics only */ }
}
progress({});
let auth;
async function token() {
  if (auth && auth.expires > Date.now()) return auth.value;
  const response = await fetch(`${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=${audience}`, {
    headers: { Authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}: identidade do GitHub não confirmada.`);
  auth = { value: (await response.json()).value, expires: Date.now() + 180000 };
  return auth.value;
}
async function send(body) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
    if (response.ok) return response.json();
    if (response.status < 500 || attempt === 2) throw Object.assign(new Error(`Import step failed (HTTP ${response.status}).`), { importStatus: response.status });
    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
  }
}
let importId;
try {
  const started = await send({ action: 'start', ...(id ? { importId: id } : {}) });
  importId = started.importId;
  const feeds = started.feeds ?? [{id:null,url:started.feedUrl}];
  const { failures, failed } = await processFeedSequence(feeds, {
    // Smaller, less parallel batches spread database writes and avoid disk I/O spikes.
    concurrency: 3,
    batchSize: 50,
    progress,
    read: async (url, count) => {
      const all = [];
      for await (const row of parseCsv(await openFeed(url))) { count(); all.push(row); }
      // Fast Shop pages keep photos where the page reader cannot see them: skip that slow step for it only.
      const noPageImages = r => /^fast ?shop/i.test(String(r.merchant_name ?? '').trim());
      const images = await repairDeadFeedImages(all.filter(r => !noPageImages(r)));
      if (images.checked) console.info(`Feed images unavailable; product page photos: ${images.repaired}, without photo: ${images.missing}, no longer sold: ${images.unavailable}.`);
      // Every remaining feed photo is fetched once: a broken, tiny, noimage.gif or store-wide placeholder main photo gives way to the row's first valid photo; rows with none are stored as missing.
      progress({ stage: 'conferindo as fotos do feed' });
      const photos = await markMissingFeedPhotos(all);
      console.info(`Feed photos checked: ${photos.checked}, main photo replaced by another feed photo: ${photos.reordered}, without photo: ${photos.missing} ${JSON.stringify(photos.reasons)}.`);
      const gtin = v => /^\d{8,14}$/.test(String(v ?? '').replace(/\D/g,'')) && /[1-9]/.test(String(v ?? ''));
      const off = v => ['0','false','no','n','out of stock','out_of_stock','unavailable'].includes(String(v ?? '').trim().toLowerCase());
      const score = r => (gtin(r.ean)||gtin(r.product_GTIN)?4:0)+(!off(r.in_stock)&&!off(r.stock_status)?2:0)+(awinImages(r).length?1:0);
      return all.map((row,i)=>({row,i,s:score(row)})).sort((a,b)=>b.s-a.s||a.i-b.i).map(x=>x.row);
    },
    batch: (batch,rows) => send({action:'batch',importId,batch,rows}),
    record: (feedId,linhas,success,reason) => send({action:'feedResult',importId,feedId,linhas,success,...(reason?{reason}:{})}),
  });
  for (const f of failed) console.error(`Feed ${f.feed ?? 'Awin'} failed ${f.reason}`);
  progress({ feed: null, stage: 'concluindo a importação' });
  const result = await send({ action: 'finish', importId, success: failures === 0 });
  if (!result.success) throw Object.assign(new Error('Import produced no valid records.'), { reported: true });
  progress({ done: true });
  console.info(`Import complete: ${result.indexed} records processed.`);
} catch (error) {
  // fetch exceptions may contain the private feed URL. Never print or store the raw exception.
  const reason = `Falhou na etapa "${current.stage}"${current.feed ? ` (${current.feed})` : ''}: ${describeFailure(error)}.`;
  if (!error?.reported) {
    progress({ reason });
    if (importId) await send({ action: 'finish', importId, success: false, error: reason }).catch(() => {});
  } else progress({ done: true });
  console.error(error?.reported ? 'Awin import finished with failures; see the reason in the admin history.' : `Awin import failed. ${reason}`);
  process.exitCode = 1;
}
