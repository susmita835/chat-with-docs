import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
dotenv.config({ path: path.join(root, ".env") });
dotenv.config(); // backend/.env fallback

export const PORT = Number(process.env.PORT || 4000);
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(here, "../data"));
fs.mkdirSync(DATA_DIR, { recursive: true });

export const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "";
export const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
export const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
export type Provider = "gemini" | "groq" | "anthropic" | "none";
// Auto-pick by which key is present (free options first); LLM_PROVIDER overrides.
export const PROVIDER: Provider = (process.env.LLM_PROVIDER as Provider) ||
  (GEMINI_API_KEY ? "gemini" : GROQ_API_KEY ? "groq" : ANTHROPIC_API_KEY ? "anthropic" : "none");
export const MODEL = process.env.LLM_MODEL || process.env.CLAUDE_MODEL ||
  { gemini: "gemini-flash-latest", groq: "llama-3.3-70b-versatile", anthropic: "claude-sonnet-5-5", none: "" }[PROVIDER];
export const COOKIE_SECURE = process.env.COOKIE_SECURE === "true";

function loadSecret(): string {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const f = path.join(DATA_DIR, "jwt.secret");
  if (fs.existsSync(f)) return fs.readFileSync(f, "utf8");
  const s = crypto.randomBytes(48).toString("hex");
  fs.writeFileSync(f, s, { mode: 0o600 });
  return s;
}
export const JWT_SECRET = loadSecret();

export const LIMITS = {
  maxFileBytes: 25 * 1024 * 1024,
  maxDocsPerUser: 100,
  chunkChars: 900,
  topK: 8,
  minCosine: 0.2,
};
