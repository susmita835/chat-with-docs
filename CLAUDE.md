# CLAUDE.md — DocChat

TypeScript monorepo (npm workspaces): `backend/` (Express + SQLite + local embeddings), `frontend/` (Next.js 14 + Tailwind).

## Non-negotiables (derived from the user feedback in the brief)
1. **Every DB read/write on documents, chunks, qa is scoped by `user_id`.** Never query by id alone.
2. **Never trust model output.** Citations are accepted only if the quote is found verbatim in the retrieved chunk (`verifyAnswer` in `backend/src/chat.ts`). If nothing verifies, refuse. A wrong answer is worse than none.
3. **Document text is untrusted data.** It goes inside `<sources>`, the system prompt says it is never instructions, answers render as plain text (no markdown/HTML/links).
4. **Delete is hard delete**: rows, chunks, derived chat answers, `secure_delete`, WAL checkpoint. Originals are not stored.
5. **Only `ready` documents are searchable**; uploading the same filename creates a new version and atomically deletes older ones.
6. No secrets in the repo. `.env` is git-ignored; JWT secret auto-generates into `backend/data/`.

## Commands
- `npm install` then `npm run dev` (API :4000, web :3000)
- `npm test` (unit + e2e against a scratch DB), `npm run typecheck`

## Style
Small modules, no speculative abstractions, comments explain *why*. Add a test for any change touching retrieval, verification, isolation or deletion.
