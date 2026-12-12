# DocChat — ask your documents, with receipts

Sign up, upload your own documents, and chat with them. Every answer quotes the passage it came from, or says it doesn't know.

TypeScript throughout: Next.js + Tailwind frontend, Express backend. RAG built from scratch (no RAG framework, no template).

## Run it

Requirements: Node 20+ and one LLM key. A free Gemini key (https://aistudio.google.com/apikey) works out of the box; Groq and Claude are supported too.

```bash
npm install
cp .env.example .env        # add ONE key: GEMINI_API_KEY (free) / GROQ_API_KEY (free) / ANTHROPIC_API_KEY
npm run dev                 # web http://localhost:3000, API http://localhost:4000
```

- First start downloads a ~25 MB embedding model (runs locally, cached in `backend/data/models`). Wait for "Embedding model ready" in the log before the first upload.
- Production-style: `npm run build && npm start`.
- Tests: `npm test` (unit tests incl. a real generated PDF table, plus an end-to-end test for auth, isolation, versioning and delete).

## How it works

```
upload → type/magic-byte check → extract (position-aware for PDF) → chunk → local embeddings → SQLite
question → hybrid retrieve (user-scoped) → Claude (JSON w/ quotes) → server verifies every quote → answer or refusal
```

| Concern from early users | What I did |
|---|---|
| **Wrong answer is worse than none; show the source** | Claude must return `answerable` plus verbatim quotes per source. The *server* checks each quote exists in the retrieved chunk; unverifiable citations are stripped, and if none remain the answer is replaced by "I couldn't find this". A relevance gate skips the LLM entirely when nothing retrieved is related. Temperature 0. Sources conflicting → the model must say so. UI shows doc, version, page and the quote. |
| **Private documents** | Every query carries `user_id` (documents, chunks, chat). Retrieval loads only the caller's chunks, so there is no cross-user vector search to leak. httpOnly SameSite cookie, bcrypt, rate limits, origin check. Embeddings are computed locally; the only thing sent to a third party is the question plus the top retrieved passages to Claude. |
| **Newer versions replace old** | Same filename (case-insensitive) → version N+1. When it finishes indexing, all older versions are deleted in the same transaction. Search only covers `ready` documents, so old text can't surface, and if the new upload fails the old one stays. |
| **Long PDFs with tables** | `pdfjs` text items are regrouped by coordinates into lines; wide horizontal gaps become cell boundaries (`Plan \| Price \| Seats`). The chunker keeps rows together and repeats the table header at the top of any chunk a table spills into. Hybrid BM25 + vector search so exact figures and clause numbers match. |
| **Documents written by others (prompt injection)** | Text is passed as quoted data under a system prompt that forbids following it; output is plain text only (no links/images/markdown to exfiltrate through); an ingest scanner flags suspicious documents with a visible warning; quote verification means injected claims can't produce fake citations. |
| **Delete means gone** | Hard delete of document, chunks/embeddings, and every stored chat answer that cited it; `secure_delete` + WAL checkpoint truncate. Originals are never stored. Account deletion endpoint exists (`DELETE /api/auth/account`). |

## Decisions and trade-offs

- **SQLite + brute-force cosine** instead of a vector DB: zero setup (one command), fine to ~100k chunks per user. Swap for pgvector when needed.
- **Local embeddings (MiniLM)** instead of an embeddings API: documents stay on the box, no second API key. Cost: lower quality than top hosted models and English-centric.
- **Quote verification over "please cite"**: prompts can be ignored; a string check can't. It's strict (normalised verbatim match), so it sometimes refuses a correct answer. I chose that bias deliberately.
- **Not streaming**: streaming would show text before it's verified, which contradicts the core promise.
- **One embedding worker queue** in-process; uploads return immediately with a "processing" status.
- Duplicate content (same SHA-256) is rejected to avoid double-counting.

## What I chose not to build (and why)

- **OCR for scanned PDFs**: they fail with a clear message rather than silently indexing nothing.
- **Reranker / query rewriting / multi-hop**: hybrid retrieval first; I'd add a reranker once there's an eval set.
- **Sharing, folders, teams, password reset, email verification**: out of scope for a first private-use version.
- **Per-document chat scoping** and answer feedback buttons: next iteration.
- **Eval harness**: I tested with hand-built documents; a real golden-question set is the first thing to build next.

## Biggest risks

1. **Verified quote ≠ correct answer.** A true quote can be used for a wrong conclusion, or retrieval can miss the one clause that contradicts it. Mitigation is showing sources; still needs an eval set and human spot checks for high-stakes use.
2. **Table extraction is heuristic.** Multi-column layouts, merged cells and rotated tables can be mis-segmented. Scanned PDFs are unsupported.
3. **Prompt injection is mitigated, not solved.** The scanner is regex-based and a determined attacker can evade it.
4. **Sensitive data goes to a third-party LLM** (question + retrieved passages). Users must be told; enterprise use would need a zero-retention agreement or a self-hosted model.
5. **Single-node SQLite, in-memory queue, JWT without revocation list**: fine for a first version, not for scale.
6. `npm audit` reports advisories in transitive dependencies (Next 14 line, sharp, tar); I'd upgrade Next before shipping.

## Layout

```
backend/src  config · db · auth · extract · chunk · embed · ingest · retrieve · chat · index
backend/test unit + e2e
frontend     app/ (page, layout) · components/ (Auth, Workspace, Documents, Chat)
```

## AI setup

See [CLAUDE.md](CLAUDE.md) for the rules the AI worked under, and [AI_NOTES.md](AI_NOTES.md) for where it was wrong.
