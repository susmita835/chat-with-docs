import { Router } from "express";
import multer from "multer";
import path from "node:path";
import { LIMITS } from "../config.js";
import { db, deleteDocument } from "../db.js";
import { requireAuth } from "../auth.js";
import { ALLOWED_EXT, checkMagic } from "../extract.js";
import { createDocument, enqueueIngest, sha256 } from "../ingest.js";
import { uploadLimiter } from "../middleware.js";

export const documentsRouter = Router();
documentsRouter.use(requireAuth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: LIMITS.maxFileBytes, files: 1 } });

const COLS = "id, name, version, status, error, warnings, pages, chunk_count, created_at";
const toApi = (d: any) => ({ ...d, warnings: d.warnings ? JSON.parse(d.warnings) : [] });

documentsRouter.get("/", (req, res) => {
  const rows = db.prepare(`SELECT ${COLS} FROM documents WHERE user_id = ? ORDER BY created_at DESC, id DESC`).all(req.userId);
  res.json(rows.map(toApi));
});

documentsRouter.post("/", uploadLimiter, (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      const tooBig = (err as any).code === "LIMIT_FILE_SIZE";
      return res.status(400).json({ error: tooBig ? "File is larger than 25 MB" : "Upload failed" });
    }
    const file = req.file;
    if (!file) return res.status(400).json({ error: "No file" });

    // multer decodes names as latin1; restore utf8 and strip any path.
    const name = path.basename(Buffer.from(file.originalname, "latin1").toString("utf8")).slice(0, 200);
    const ext = path.extname(name).toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) return res.status(400).json({ error: `Unsupported type. Use ${ALLOWED_EXT.join(", ")}` });
    if (!file.size) return res.status(400).json({ error: "File is empty" });
    if (!checkMagic(file.buffer, ext)) return res.status(400).json({ error: "File content doesn't match its extension" });

    const uid = req.userId!;
    const { c } = db.prepare("SELECT COUNT(*) c FROM documents WHERE user_id = ?").get(uid) as { c: number };
    if (c >= LIMITS.maxDocsPerUser) return res.status(400).json({ error: "Document limit reached" });

    const hash = sha256(file.buffer);
    const dup = db
      .prepare("SELECT name FROM documents WHERE user_id = ? AND content_hash = ? AND status != 'failed'")
      .get(uid, hash) as { name: string } | undefined;
    if (dup) return res.status(409).json({ error: `This exact file is already uploaded as "${dup.name}"` });

    const id = createDocument(uid, name, hash);
    enqueueIngest(uid, id, file.buffer, name);
    res.status(202).json(toApi(db.prepare(`SELECT ${COLS} FROM documents WHERE id = ?`).get(id)));
  });
});

documentsRouter.delete("/:id", (req, res) => {
  if (!deleteDocument(req.userId!, Number(req.params.id))) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});
