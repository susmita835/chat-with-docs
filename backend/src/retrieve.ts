import { db } from "./db.js";
import { embed, fromBlob } from "./embed.js";
import { LIMITS } from "./config.js";

export interface Hit {
  chunkId: number;
  documentId: number;
  docName: string;
  version: number;
  page: number | null;
  text: string;
  cosine: number;
}

const STOP = new Set(
  "a an the and or of to in on for with is are was were be been it its this that these those as at by from what which who whom how when where why do does did can could should would will shall may might about into than then there their they them you your i we our not no".split(" ")
);
export const tokenize = (s: string) =>
  (s.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}.%$]*/gu) ?? []).filter((t) => !STOP.has(t) && t.length > 1);

/**
 * Hybrid retrieval, strictly scoped to one user: dense cosine (semantic) +
 * BM25 (exact terms, numbers, clause ids), fused with reciprocal rank fusion.
 * Only chunks of 'ready' documents are searched, so replaced/deleted versions
 * can never surface.
 */
export async function retrieve(userId: number, query: string): Promise<Hit[]> {
  const rows = db
    .prepare(
      `SELECT c.id, c.document_id, c.page, c.text, c.embedding, d.name, d.version
         FROM chunks c JOIN documents d ON d.id = c.document_id
        WHERE c.user_id = ? AND d.user_id = ? AND d.status = 'ready'`
    )
    .all(userId, userId) as any[];
  if (!rows.length) return [];

  const [qv] = await embed([query]);
  const cos = rows.map((r) => {
    const v = fromBlob(r.embedding);
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i] * qv[i];
    return s;
  });

  // BM25
  const qt = [...new Set(tokenize(query))];
  const docsTok = rows.map((r) => tokenize(r.text));
  const avgLen = docsTok.reduce((n, d) => n + d.length, 0) / rows.length || 1;
  const df = new Map<string, number>();
  for (const t of qt) df.set(t, docsTok.filter((d) => d.includes(t)).length);
  const bm = docsTok.map((d) => {
    let s = 0;
    for (const t of qt) {
      const f = d.filter((x) => x === t).length;
      if (!f) continue;
      const n = df.get(t)!;
      const idf = Math.log(1 + (rows.length - n + 0.5) / (n + 0.5));
      s += (idf * f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (d.length / avgLen)));
    }
    return s;
  });

  const rank = (scores: number[]) => {
    const order = scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]);
    const r = new Array(scores.length).fill(0);
    order.forEach(([, i], pos) => (r[i] = pos + 1));
    return r;
  };
  const rc = rank(cos);
  const rb = rank(bm);
  const fused = rows.map((_, i) => 1 / (60 + rc[i]) + (bm[i] > 0 ? 1 / (60 + rb[i]) : 0));

  const idx = fused.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).slice(0, LIMITS.topK).map(([, i]) => i);
  // Relevance gate: nothing semantically close and no keyword hit -> retrieve nothing.
  const best = Math.max(...idx.map((i) => cos[i]));
  const anyKeyword = idx.some((i) => bm[i] > 0);
  if (best < LIMITS.minCosine && !anyKeyword) return [];

  return idx.map((i) => ({
    chunkId: rows[i].id,
    documentId: rows[i].document_id,
    docName: rows[i].name,
    version: rows[i].version,
    page: rows[i].page,
    text: rows[i].text,
    cosine: cos[i],
  }));
}
