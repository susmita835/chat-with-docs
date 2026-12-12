"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { api, type QA } from "@/lib/api";
import { SendIcon, SparkIcon, QuoteIcon } from "./icons";

export default function Chat({
  history,
  setHistory,
  ready,
  total,
  flash,
}: {
  history: QA[];
  setHistory: React.Dispatch<React.SetStateAction<QA[]>>;
  ready: number;
  total: number;
  flash: (m: string) => void;
}) {
  const [q, setQ] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history, pending]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const question = q.trim();
    if (!question || pending) return;
    setQ("");
    setPending(question);
    try {
      const r = await api<QA>("/chat", { method: "POST", body: JSON.stringify({ question }) });
      setHistory((h) => [...h, r]);
    } catch (e: any) {
      flash(e.message);
      setQ(question);
    } finally {
      setPending(null);
    }
  }

  async function clear() {
    if (!confirm("Erase this whole conversation permanently?")) return;
    await api("/history", { method: "DELETE" }).catch(() => {});
    setHistory([]);
  }

  return (
    <section className="card flex min-h-0 flex-col">
      <div className="flex-1 space-y-6 overflow-y-auto p-5 md:p-7">
        {history.length === 0 && !pending && (
          <div className="grid h-full place-items-center">
            <div className="max-w-sm text-center animate-rise">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                <SparkIcon className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-semibold">
                {total === 0 ? "Upload a document to start" : ready === 0 ? "Indexing your documents…" : "Ask anything about your documents"}
              </h2>
              <p className="mt-1.5 text-sm text-ink-600">
                Answers always include the exact passage they came from. If it isn't in your documents, you'll be told so.
              </p>
            </div>
          </div>
        )}

        {history.map((m) => (
          <Message key={m.id} m={m} />
        ))}

        {pending && (
          <>
            <Bubble text={pending} />
            <div className="flex items-center gap-1.5 pl-1 text-ink-400">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-2 w-2 animate-dot rounded-full bg-brand-500" style={{ animationDelay: `${i * 0.18}s` }} />
              ))}
              <span className="ml-2 text-xs">Reading your documents…</span>
            </div>
          </>
        )}
        <div ref={end} />
      </div>

      <form onSubmit={send} className="border-t border-ink-100 p-3 md:p-4">
        <div className="flex items-end gap-2">
          <textarea
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            rows={1}
            maxLength={1000}
            placeholder={ready ? "Ask a question about your documents…" : "Upload a document first…"}
            disabled={!ready}
            className="input max-h-32 min-h-[44px] resize-none"
          />
          <button className="btn-primary h-[44px] shrink-0" disabled={!q.trim() || !!pending || !ready} aria-label="Send">
            <SendIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between px-1 text-xs text-ink-400">
          <span>Answers are verified against your documents. Check the sources for important decisions.</span>
          {history.length > 0 && <button type="button" onClick={clear} className="hover:text-red-600">Clear chat</button>}
        </div>
      </form>
    </section>
  );
}

function Bubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end animate-rise">
      <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-sm text-white">{text}</p>
    </div>
  );
}

function Message({ m }: { m: QA }) {
  const [open, setOpen] = useState<number | null>(null);
  const parts = m.answer.split(/(\[\d+\])/g);
  return (
    <div className="space-y-3">
      <Bubble text={m.question} />
      <div className="animate-rise">
        <div className={`max-w-[92%] rounded-2xl rounded-tl-md border p-4 text-sm leading-relaxed ${m.refused ? "border-amber-200 bg-amber-50 text-amber-900" : "border-ink-100 bg-white"}`}>
          <p className="whitespace-pre-wrap">
            {parts.map((p, i) => {
              const n = /^\[(\d+)\]$/.exec(p)?.[1];
              if (!n) return <Fragment key={i}>{p}</Fragment>;
              return (
                <button key={i} onClick={() => setOpen(open === +n ? null : +n)} className={`mx-0.5 inline-grid h-5 min-w-5 place-items-center rounded-md px-1 align-text-top text-[11px] font-bold transition ${open === +n ? "bg-brand-600 text-white" : "bg-brand-100 text-brand-700 hover:bg-brand-200"}`}>
                  {n}
                </button>
              );
            })}
          </p>

          {m.citations.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-ink-100 pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">Sources</p>
              {m.citations.map((c) => (
                <div key={c.n} className={`rounded-xl border p-3 transition ${open === c.n ? "border-brand-400 bg-brand-50" : "border-ink-100 bg-ink-50"}`}>
                  <button className="flex w-full items-center gap-2 text-left text-xs font-semibold" onClick={() => setOpen(open === c.n ? null : c.n)}>
                    <span className="grid h-5 min-w-5 place-items-center rounded-md bg-brand-600 px-1 text-[11px] text-white">{c.n}</span>
                    <span className="truncate">{c.docName}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 font-medium text-ink-600">v{c.version}</span>
                    {c.page && <span className="font-medium text-ink-400">p. {c.page}</span>}
                  </button>
                  {c.quotes.map((qt, i) => (
                    <blockquote key={i} className={`mt-2 flex gap-2 border-l-2 border-brand-400 pl-3 text-xs italic text-ink-600 ${open === c.n ? "" : "line-clamp-2"}`}>
                      <QuoteIcon className="mt-0.5 h-3 w-3 shrink-0 text-brand-400" />
                      <span className="whitespace-pre-wrap">{qt}</span>
                    </blockquote>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
