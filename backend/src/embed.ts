import path from "node:path";
import { DATA_DIR } from "./config.js";

// Local embedding model: documents never leave the server for embedding.
let extractorP: Promise<any> | null = null;

async function getExtractor() {
  if (!extractorP) {
    extractorP = (async () => {
      const { pipeline, env } = await import("@huggingface/transformers");
      env.cacheDir = path.join(DATA_DIR, "models");
      return pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
    })();
    extractorP.catch(() => (extractorP = null));
  }
  return extractorP;
}

export function warmEmbedder() {
  return getExtractor();
}

export async function embed(texts: string[]): Promise<Float32Array[]> {
  const ex = await getExtractor();
  const res: Float32Array[] = [];
  for (let i = 0; i < texts.length; i += 16) {
    const batch = texts.slice(i, i + 16);
    const out = await ex(batch, { pooling: "mean", normalize: true });
    const dim = out.dims[1] as number;
    const data = out.data as Float32Array;
    for (let j = 0; j < batch.length; j++) res.push(data.slice(j * dim, (j + 1) * dim));
  }
  return res;
}

export const toBlob = (v: Float32Array) => Buffer.from(v.buffer, v.byteOffset, v.byteLength);
export const fromBlob = (b: Buffer) =>
  new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
