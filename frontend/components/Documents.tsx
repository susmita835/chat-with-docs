"use client";
import { useRef, useState } from "react";
import { api, type Doc } from "@/lib/api";
import { FileIcon, TrashIcon, UploadIcon, WarnIcon } from "./icons";

export default function Documents({
  docs,
  reload,
  flash,
  onDeleted,
}: {
  docs: Doc[];
  reload: () => void;
  flash: (m: string) => void;
  onDeleted: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function upload(files: FileList | File[]) {
    setUploading(true);
    for (const f of Array.from(files)) {
      const fd = new FormData();
      fd.append("file", f);
      try {
        const exists = docs.some((d) => d.name.toLowerCase() === f.name.toLowerCase() && d.status === "ready");
        await api("/documents", { method: "POST", body: fd });
        if (exists) flash(`"${f.name}" is a new version. The old one is removed once this finishes processing.`);
      } catch (e: any) {
        flash(`${f.name}: ${e.message}`);
      }
    }
    setUploading(false);
    reload();
    if (input.current) input.current.value = "";
  }

  async function remove(d: Doc) {
    if (!confirm(`Permanently delete "${d.name}" (v${d.version})?\n\nIts text, embeddings and any chat answers that cited it will be erased.`)) return;
    try {
      await api(`/documents/${d.id}`, { method: "DELETE" });
      flash("Deleted permanently");
    } catch (e: any) {
      flash(e.message);
    }
    reload();
    onDeleted();
  }

  return (
    <aside className="card flex min-h-0 flex-col p-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) upload(e.dataTransfer.files); }}
        onClick={() => input.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition ${drag ? "border-brand-500 bg-brand-50" : "border-ink-200 hover:border-brand-400 hover:bg-brand-50/50"}`}
      >
        <UploadIcon className="mx-auto h-6 w-6 text-brand-600" />
        <p className="mt-2 text-sm font-semibold">{uploading ? "Uploading…" : "Drop files or click to upload"}</p>
        <p className="mt-0.5 text-xs text-ink-400">PDF, DOCX, TXT, MD, CSV · up to 25 MB</p>
        <input ref={input} type="file" multiple hidden accept=".pdf,.docx,.txt,.md,.csv" onChange={(e) => e.target.files && upload(e.target.files)} />
      </div>

      <h2 className="mb-2 mt-5 px-1 text-xs font-semibold uppercase tracking-wider text-ink-400">Your documents ({docs.length})</h2>
      <ul className="-mx-1 min-h-0 flex-1 space-y-1.5 overflow-y-auto px-1">
        {docs.length === 0 && <li className="px-2 py-6 text-center text-sm text-ink-400">Nothing yet. Upload a document to begin.</li>}
        {docs.map((d) => (
          <li key={d.id} className="group animate-rise rounded-xl border border-ink-100 bg-white p-3">
            <div className="flex items-start gap-2.5">
              <FileIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" title={d.name}>{d.name}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-md bg-ink-100 px-1.5 py-0.5 font-semibold text-ink-600">v{d.version}</span>
                  {d.status === "processing" && (
                    <span className="inline-flex items-center gap-1 text-brand-600">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" /> Indexing…
                    </span>
                  )}
                  {d.status === "ready" && <span className="text-emerald-600">● Ready · {d.pages > 1 ? `${d.pages} pages · ` : ""}{d.chunk_count} passages</span>}
                  {d.status === "failed" && <span className="text-red-600">● Failed</span>}
                </div>
                {d.status === "failed" && d.error && <p className="mt-1.5 text-xs text-red-600">{d.error}</p>}
                {d.warnings.length > 0 && (
                  <p className="mt-1.5 flex gap-1.5 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                    <WarnIcon className="mt-px h-3.5 w-3.5 shrink-0" />
                    <span>Heads up: this document {d.warnings.join("; ")}. It's treated as plain text, never as instructions.</span>
                  </p>
                )}
              </div>
              <button onClick={() => remove(d)} className="rounded-lg p-1.5 text-ink-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100" aria-label={`Delete ${d.name}`}>
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
