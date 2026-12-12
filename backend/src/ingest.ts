import crypto from "node:crypto";
import { db, deleteDocumentRaw } from "./db.js";
import { extract } from "./extract.js";
import { chunkPages } from "./chunk.js";
import { embed, toBlob } from "./embed.js";
import { LIMITS } from "./config.js";

const INJECTION_PATTERNS: [RegExp, string][] = [
  [/ignore (all |any )?(the )?(previous|prior|above) (instructions|prompts?)/i, "contains text that tries to override AI instructions"],
  [/disregard (all |any )?(the )?(previous|prior|above)/i, "contains text that tries to override AI instructions"],
  [/(reveal|print|show|repeat) (your|the) (system )?prompt/i, "asks the AI to reveal its prompt"],
  [/you are now (a|an|in) /i, "tries to reassign the AI's role"],
  [/<\/?(system|assistant|sources?|instructions?)>/i, "contains fake system/prompt tags"],
  [/do not (tell|inform|mention).{0,40}(user|reader)/i, "asks the AI to hide information from the user"],
];

export function scanWarnings(text: string): string[] {
  const w = new Set<string>();
  for (const [re, msg] of INJECTION_PATTERNS) if (re.test(text)) w.add(msg);
  return [...w];
}

export const sha256 = (b: Buffer) => crypto.createHash("sha256").update(b).digest("hex");

export function createDocument(userId: number, name: string, hash: string): number {
  const prev = db
    .prepare("SELECT MAX(version) v FROM documents WHERE user_id = ? AND lower(name) = lower(?)")
    .get(userId, name) as { v: number | null };
  const r = db
    .prepare("INSERT INTO documents (user_id, name, version, content_hash) VALUES (?,?,?,?)")
    .run(userId, name, (prev.v ?? 0) + 1, hash);
  return Number(r.lastInsertRowid);
}

// Single worker queue: embedding is CPU-bound; keep the API responsive.
let chain: Promise<unknown> = Promise.resolve();
export function enqueueIngest(userId: number, docId: number, buf: Buffer, name: string) {
  chain = chain.then(() => ingest(userId, docId, buf, name)).catch(() => {});
}

async function ingest(userId: number, docId: number, buf: Buffer, name: string) {
  try {
    const pages = await extract(buf, name);
    const totalChars = pages.reduce((n, p) => n + p.lines.reduce((m, l) => m + l.text.length, 0), 0);
    if (totalChars < 20)
      throw new Error("No extractable text found. Scanned/image-only files aren't supported yet (no OCR).");

    const chunks = chunkPages(pages, LIMITS.chunkChars);
    const warnings = scanWarnings(chunks.map((c) => c.text).join("\n"));
    const vectors = await embed(chunks.map((c) => c.text));

    const tx = db.transaction(() => {
      // The user may have deleted this upload while it was processing.
      const still = db.prepare("SELECT 1 FROM documents WHERE id = ? AND user_id = ?").get(docId, userId);
      if (!still) return;
      const ins = db.prepare(
        "INSERT INTO chunks (user_id, document_id, page, idx, text, embedding) VALUES (?,?,?,?,?,?)"
      );
      chunks.forEach((c, i) => ins.run(userId, docId, c.page, i, c.text, toBlob(vectors[i])));
      db.prepare(
        "UPDATE documents SET status='ready', pages=?, chunk_count=?, warnings=? WHERE id = ?"
      ).run(pages.length, chunks.length, JSON.stringify(warnings), docId);
      // New version is live -> remove every older version of the same file, atomically.
      const old = db
        .prepare("SELECT id FROM documents WHERE user_id = ? AND lower(name) = lower(?) AND id < ?")
        .all(userId, name, docId) as { id: number }[];
      for (const o of old) deleteDocumentRaw(userId, o.id);
    });
    tx();
    db.pragma("wal_checkpoint(TRUNCATE)");
  } catch (e: any) {
    db.prepare("UPDATE documents SET status='failed', error=? WHERE id = ? AND user_id = ?").run(
      String(e?.message || e).slice(0, 300),
      docId,
      userId
    );
  }
}
