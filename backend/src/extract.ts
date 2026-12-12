import path from "node:path";

export interface Line {
  text: string;
  row: boolean; // true if this line looks like a table row (multiple cells)
}
export interface PageText {
  page: number | null;
  lines: Line[];
}

export const ALLOWED_EXT = [".pdf", ".txt", ".md", ".csv", ".docx"];

export function checkMagic(buf: Buffer, ext: string): boolean {
  if (ext === ".pdf") return buf.subarray(0, 5).toString("latin1") === "%PDF-";
  if (ext === ".docx") return buf[0] === 0x50 && buf[1] === 0x4b; // zip
  return !buf.subarray(0, 4096).includes(0); // text: no NUL bytes
}

export async function extract(buf: Buffer, filename: string): Promise<PageText[]> {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".pdf") return extractPdf(buf);
  if (ext === ".docx") {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer: buf });
    return [{ page: null, lines: textToLines(value) }];
  }
  const text = buf.toString("utf8");
  if (ext === ".csv") {
    const lines = text.split(/\r?\n/).filter((l) => l.trim()).map((l) => ({ text: l.split(",").map((c) => c.trim()).join(" | "), row: true }));
    return [{ page: null, lines }];
  }
  return [{ page: null, lines: textToLines(text) }];
}

function textToLines(text: string): Line[] {
  return text
    .split(/\r?\n/)
    .map((t) => t.replace(/\s+$/g, ""))
    .filter((t) => t.trim())
    .map((t) => ({ text: t.trim(), row: /\S\s*\|\s*\S/.test(t) || /\t/.test(t) }));
}

interface Item {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Position-aware PDF extraction. Plain text extraction flattens tables into a
 * soup of numbers; here we rebuild visual lines from coordinates and mark wide
 * horizontal gaps as cell boundaries ("a | b | c") so table rows stay intact.
 */
async function extractPdf(buf: Buffer): Promise<PageText[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buf),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
    verbosity: 0,
  }).promise;
  const pages: PageText[] = [];
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const items: Item[] = [];
      for (const it of content.items as any[]) {
        if (typeof it.str !== "string" || !it.str.trim()) continue;
        items.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.height) || 10 });
      }
      pages.push({ page: p, lines: itemsToLines(items) });
      page.cleanup();
    }
  } finally {
    await doc.destroy();
  }
  return pages;
}

export function itemsToLines(items: Item[]): Line[] {
  items.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: Item[][] = [];
  for (const it of items) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last[0].y - it.y) <= Math.max(2.5, it.h * 0.4)) last.push(it);
    else rows.push([it]);
  }
  const out: Line[] = [];
  for (const r of rows) {
    r.sort((a, b) => a.x - b.x);
    const cells: string[] = [];
    let cur = r[0].str.trim();
    for (let i = 1; i < r.length; i++) {
      const prev = r[i - 1];
      const gap = r[i].x - (prev.x + prev.w);
      if (gap > Math.max(9, r[i].h * 1.1)) {
        cells.push(cur);
        cur = r[i].str.trim();
      } else {
        const needsSpace = gap > 0.8 && !/\s$/.test(prev.str) && !/^\s/.test(r[i].str);
        cur += (needsSpace ? " " : "") + r[i].str.trim();
      }
    }
    cells.push(cur);
    const text = cells.filter(Boolean).join(" | ");
    if (text) out.push({ text, row: cells.length >= 2 });
  }
  return out;
}
