import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { PORT } from "./config.js";
import { db } from "./db.js";
import { authRouter } from "./auth.js";
import { documentsRouter } from "./routes/documents.js";
import { chatRouter } from "./routes/chat.js";
import { authLimiter, sameOriginOnly } from "./middleware.js";
import { llmConfigured } from "./chat.js";
import { warmEmbedder } from "./embed.js";

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "50kb" }));
app.use(cookieParser());
app.use(sameOriginOnly);

app.get("/api/health", (_req, res) => res.json({ ok: true, llm: llmConfigured() }));

app.use("/api/auth", authLimiter, authRouter);
app.use("/api/documents", documentsRouter);
app.use("/api", chatRouter);

// A crash mid-ingest leaves rows stuck in 'processing' forever; fail them so the user can re-upload.
db.prepare("UPDATE documents SET status='failed', error='Processing was interrupted. Please re-upload.' WHERE status='processing'").run();

app.listen(PORT, () => {
  console.log(`API on http://localhost:${PORT} (LLM ${llmConfigured() ? "configured" : "NOT configured: set GEMINI_API_KEY (free) in .env"})`);
  warmEmbedder()
    .then(() => console.log("Embedding model ready"))
    .catch((e) => console.error("Embedding model failed to load:", e.message));
});
