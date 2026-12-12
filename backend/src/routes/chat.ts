import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { requireAuth } from "../auth.js";
import { retrieve } from "../retrieve.js";
import { answerQuestion, llmConfigured, type Turn } from "../chat.js";
import { chatLimiter } from "../middleware.js";

export const chatRouter = Router();
chatRouter.use(requireAuth);

const body = z.object({ question: z.string().trim().min(2).max(1000) });

chatRouter.post("/chat", chatLimiter, async (req, res) => {
  const parsed = body.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Please enter a question (max 1000 chars)" });
  if (!llmConfigured())
    return res.status(503).json({ error: "No LLM key configured. Set GEMINI_API_KEY (free), GROQ_API_KEY (free) or ANTHROPIC_API_KEY in .env" });

  const uid = req.userId!;
  const question = parsed.data.question;
  try {
    const prior = db
      .prepare("SELECT question, answer, refused FROM qa WHERE user_id = ? ORDER BY id DESC LIMIT 3")
      .all(uid) as { question: string; answer: string; refused: number }[];
    const history: Turn[] = prior.filter((t) => !t.refused).reverse();

    // A short follow-up ("and for 2023?") needs the previous question to retrieve anything useful.
    const query = question.length < 40 && prior[0] ? `${prior[0].question} ${question}` : question;

    const hits = await retrieve(uid, query);
    const result = await answerQuestion(question, hits, history);

    const docIds = [...new Set(result.citations.map((c) => c.documentId))];
    const { lastInsertRowid } = db
      .prepare("INSERT INTO qa (user_id, question, answer, citations, doc_ids, refused) VALUES (?,?,?,?,?,?)")
      .run(uid, question, result.answer, JSON.stringify(result.citations), JSON.stringify(docIds), result.refused ? 1 : 0);
    res.json({ id: Number(lastInsertRowid), question, ...result });
  } catch (e: any) {
    console.error("chat error:", e?.status ?? "", e?.message);
    res.status(502).json({ error: "The AI service failed. Please try again." });
  }
});

chatRouter.get("/history", (req, res) => {
  const rows = db
    .prepare("SELECT id, question, answer, citations, refused FROM qa WHERE user_id = ? ORDER BY id ASC LIMIT 200")
    .all(req.userId) as any[];
  res.json(rows.map((r) => ({ ...r, citations: JSON.parse(r.citations), refused: !!r.refused })));
});

chatRouter.delete("/history", (req, res) => {
  db.prepare("DELETE FROM qa WHERE user_id = ?").run(req.userId);
  db.pragma("wal_checkpoint(TRUNCATE)");
  res.json({ ok: true });
});
