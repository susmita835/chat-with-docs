import Database from "better-sqlite3";
import path from "node:path";
import { DATA_DIR } from "./config.js";

export const db = new Database(path.join(DATA_DIR, process.env.DB_FILE || "app.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("secure_delete = ON"); // overwrite deleted content with zeros

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  pw_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'processing', -- processing | ready | failed
  error TEXT,
  warnings TEXT,            -- JSON array of strings
  content_hash TEXT NOT NULL,
  pages INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_docs_user ON documents(user_id);
CREATE TABLE IF NOT EXISTS chunks (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page INTEGER,
  idx INTEGER NOT NULL,
  text TEXT NOT NULL,
  embedding BLOB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chunks_user ON chunks(user_id);
CREATE INDEX IF NOT EXISTS idx_chunks_doc ON chunks(document_id);
CREATE TABLE IF NOT EXISTS qa (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  citations TEXT NOT NULL,  -- JSON
  doc_ids TEXT NOT NULL,    -- JSON array of document ids the answer relied on
  refused INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_qa_user ON qa(user_id);
`);

/**
 * Hard-delete a document and everything derived from it: chunks (cascade),
 * and any stored chat answers that cited it. Scoped by user_id.
 */
export function deleteDocumentRaw(userId: number, docId: number): boolean {
  db.prepare(
    `DELETE FROM qa WHERE user_id = ? AND EXISTS
       (SELECT 1 FROM json_each(qa.doc_ids) WHERE value = ?)`
  ).run(userId, docId);
  return db.prepare(`DELETE FROM documents WHERE id = ? AND user_id = ?`).run(docId, userId).changes > 0;
}

export function deleteDocument(userId: number, docId: number): boolean {
  const ok = db.transaction(() => deleteDocumentRaw(userId, docId))();
  if (ok) db.pragma("wal_checkpoint(TRUNCATE)");
  return ok;
}
