# AI setup

Tool: Claude Code, working under [CLAUDE.md](CLAUDE.md). Main prompt: the take-home brief itself, plus "build the first shippable version, fast, productive and beautiful".

## Where the AI was wrong, and how it was caught

**Delete helper reused inside a transaction.** The first version of `deleteDocument()` opened its own transaction and ran `PRAGMA wal_checkpoint(TRUNCATE)` at the end. The ingest step then reused it to remove old versions *inside* its own "swap in the new version" transaction, with a comment claiming SQLite would nest it safely. A checkpoint cannot run mid-transaction, and the swap would not have been cleanly atomic. Caught on re-reading the ingest code against the "new version replaces old atomically" requirement, before any test ran. Fix: split into `deleteDocumentRaw` (no transaction, no checkpoint, used inside the swap) and `deleteDocument` (wraps it and checkpoints afterwards). The e2e test (`backend/test/e2e.test.ts`, "isolation, versioning, delete") now covers the version swap.

**Second catch:** the test script used a `test/*.test.ts` glob, which Windows `cmd` doesn't expand, so `npm test` found nothing. Seen when running it; fixed by listing the files.

**Verifier rejected correct table answers.** The citation checker required a quote of at least 8 characters after normalisation. I wrote that threshold to block trivial fragments and never tried it on a real table row. With the Gemini model, "What does the Pro plan cost?" returned the correct answer `$49` with the exact quote `Pro | $49 | 25`, which normalises to 7 characters, so the server refused a correct answer. Caught by running the full answer path against a document with a pricing table and printing the raw model output, which showed the model was right and my check was wrong. Fix: minimum 6 characters, plus a regression test for short table rows (and one proving a bare `$49` still does not verify).

> Replace or add to this with your own examples from your demo session if you hit others.
