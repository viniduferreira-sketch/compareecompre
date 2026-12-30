import { describe, expect, it } from 'vitest';
import { parseCsv } from '../../scripts/awin-feed-reader.mjs';
import { describeFailure, safeReason } from '../../scripts/awin-failure.mjs';
import { processFeedSequence } from '../../scripts/awin-feed-sequence.mjs';

const streamOf = chunks => new ReadableStream({ start(c) { for (const x of chunks) c.enqueue(x); c.close(); } });
async function rows(chunks) { const out = []; for await (const r of parseCsv(streamOf(chunks))) out.push(r); return out; }

describe('leitura do CSV em pedaços', () => {
  it('mantém aspas, aspas escapadas, vírgulas e quebras de linha divididas entre pedaços', async () => {
    const text = 'a,b,c\r\n"x, ""y""",plain,"multi\nline"\nlast,"q""",z\n';
    const expected = [{ a: 'x, "y"', b: 'plain', c: 'multi\nline' }, { a: 'last', b: 'q"', c: 'z' }];
    expect(await rows([text])).toEqual(expected);
    for (let size = 1; size <= 7; size++) {
      const chunks = []; for (let i = 0; i < text.length; i += size) chunks.push(text.slice(i, i + size));
      expect(await rows(chunks)).toEqual(expected);
    }
  });
});

describe('motivos de falha da importação', () => {
  it('nunca guarda endereço ou chave do feed', () => {
    const error = new TypeError('fetch failed https://productdata.awin.com/datafeed/download/apikey/abc123/x');
    expect(describeFailure(error)).toBe('erro de conexão');
    expect(safeReason('falhou em https://productdata.awin.com/datafeed/download/apikey/abc123')).not.toContain('abc123');
  });
  it('informa o código HTTP do download e do site', () => {
    expect(describeFailure(new Error('HTTP 429: download recusado.'))).toBe('HTTP 429: download recusado');
    expect(describeFailure(Object.assign(new Error('x'), { importStatus: 500 }))).toBe('o site respondeu HTTP 500');
    expect(describeFailure(Object.assign(new Error('t'), { name: 'TimeoutError' }))).toBe('tempo esgotado');
  });
  it('registra o lote que falhou com o código HTTP, sem bloquear os outros feeds', async () => {
    const results = [], sent = [];
    const out = await processFeedSequence([{ id: 'a', nome: 'C&A BR', url: 'a' }, { id: 'b', nome: 'LG BR', url: 'b' }], {
      concurrency: 3,
      read: async (u, count) => { const r = Array.from({ length: 250 }, (_, i) => ({ i })); r.forEach(count); return r; },
      batch: async (n) => { sent.push(n); if (n === 1) throw Object.assign(new Error('x'), { importStatus: 500 }); },
      record: async (...args) => results.push(args),
    });
    expect(results).toEqual([['a', 250, false, 'ao enviar o lote 1: o site respondeu HTTP 500'], ['b', 250, true]]);
    expect(out.failed).toEqual([{ feed: 'C&A BR', reason: 'ao enviar o lote 1: o site respondeu HTTP 500' }]);
    expect([...sent].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
