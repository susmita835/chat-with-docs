import rateLimit from "express-rate-limit";
import type { Request, Response, NextFunction } from "express";

const limiter = (windowMs: number, limit: number) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false });

export const authLimiter = limiter(15 * 60_000, 40);
export const chatLimiter = limiter(60_000, 20);
export const uploadLimiter = limiter(60_000, 15);

/** Cookie is SameSite=Lax already; this also rejects state-changing requests from another origin. */
export function sameOriginOnly(req: Request, res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    const host = new URL(origin).host;
    if (host === req.headers.host || host === req.headers["x-forwarded-host"]) return next();
  } catch {
    /* fall through */
  }
  res.status(403).json({ error: "Cross-site request blocked" });
}
