import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { JWT_SECRET, COOKIE_SECURE } from "./config.js";

declare global {
  namespace Express {
    interface Request {
      userId?: number;
    }
  }
}

const COOKIE = "session";
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

function setSession(res: Response, userId: number) {
  const token = jwt.sign({ uid: userId }, JWT_SECRET, { expiresIn: "7d" });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIE_SECURE,
    maxAge: 7 * 24 * 3600 * 1000,
    path: "/",
  });
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE];
  if (!token) return res.status(401).json({ error: "Not signed in" });
  try {
    const p = jwt.verify(token, JWT_SECRET) as { uid: number };
    const exists = db.prepare("SELECT 1 FROM users WHERE id = ?").get(p.uid);
    if (!exists) return res.status(401).json({ error: "Not signed in" });
    req.userId = p.uid;
    next();
  } catch {
    res.status(401).json({ error: "Session expired" });
  }
}

const creds = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export const authRouter = Router();

authRouter.post("/signup", async (req, res) => {
  const p = creds.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: p.error.issues[0].message });
  const { email, password } = p.data;
  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email))
    return res.status(409).json({ error: "An account with this email already exists" });
  const hash = await bcrypt.hash(password, 11);
  const r = db.prepare("INSERT INTO users (email, pw_hash) VALUES (?, ?)").run(email, hash);
  setSession(res, Number(r.lastInsertRowid));
  res.json({ email });
});

authRouter.post("/login", async (req, res) => {
  const p = creds.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "Invalid email or password" });
  const row = db.prepare("SELECT id, pw_hash FROM users WHERE email = ?").get(p.data.email) as
    | { id: number; pw_hash: string }
    | undefined;
  const ok = await bcrypt.compare(p.data.password, row?.pw_hash ?? DUMMY_HASH); // constant-ish time
  if (!row || !ok) return res.status(401).json({ error: "Invalid email or password" });
  setSession(res, row.id);
  res.json({ email: p.data.email });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE, { path: "/" });
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, (req, res) => {
  const u = db.prepare("SELECT email FROM users WHERE id = ?").get(req.userId) as { email: string };
  res.json({ email: u.email });
});

/** Permanently delete the account and all data. */
authRouter.delete("/account", requireAuth, (req, res) => {
  db.prepare("DELETE FROM users WHERE id = ?").run(req.userId); // cascades to docs, chunks, qa
  db.pragma("wal_checkpoint(TRUNCATE)");
  res.clearCookie(COOKIE, { path: "/" });
  res.json({ ok: true });
});
