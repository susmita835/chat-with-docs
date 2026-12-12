export interface Doc {
  id: number;
  name: string;
  version: number;
  status: "processing" | "ready" | "failed";
  error: string | null;
  warnings: string[];
  pages: number;
  chunk_count: number;
  created_at: string;
}
export interface Citation {
  n: number;
  documentId: number;
  docName: string;
  version: number;
  page: number | null;
  quotes: string[];
}
export interface QA {
  id: number;
  question: string;
  answer: string;
  citations: Citation[];
  refused: boolean;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {};
  if (init?.body && !(init.body instanceof FormData)) headers["Content-Type"] = "application/json";
  const res = await fetch(`/api${path}`, { credentials: "same-origin", ...init, headers: { ...headers, ...(init?.headers as any) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data?.error || `Request failed (${res.status})`);
  return data as T;
}
