import type { Line, PageText } from "./extract.js";

export interface Chunk {
  page: number | null;
  text: string;
}

/**
 * Line-based chunker. Keeps table rows together, and when a table spans a chunk
 * boundary the table's header row is repeated at the top of the next chunk so a
 * cell is never retrieved without its column names.
 */
export function chunkPages(pages: PageText[], max = 900): Chunk[] {
  const out: Chunk[] = [];
  for (const p of pages) {
    let cur: string[] = [];
    let len = 0;
    let header: string | null = null;
    let prevRow = false;
    const flush = () => {
      const text = cur.join("\n").trim();
      if (text.length >= 15) out.push({ page: p.page, text });
    };
    for (const line of explode(p.lines, max)) {
      if (line.row) {
        if (!prevRow) header = line.text;
      } else header = null;
      prevRow = line.row;
      if (len + line.text.length + 1 > max && cur.length) {
        flush();
        const carry = line.row ? (header && line.text !== header ? [header] : []) : cur.slice(-1); // overlap for prose
        cur = [...carry];
        len = cur.reduce((n, l) => n + l.length + 1, 0);
      }
      cur.push(line.text);
      len += line.text.length + 1;
    }
    if (cur.length) flush();
  }
  return out;
}

function explode(lines: Line[], max: number): Line[] {
  const res: Line[] = [];
  for (const l of lines) {
    if (l.text.length <= max) res.push(l);
    else for (let i = 0; i < l.text.length; i += max - 100) res.push({ text: l.text.slice(i, i + max), row: false });
  }
  return res;
}
