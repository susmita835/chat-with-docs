"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { Logo, ShieldIcon, QuoteIcon, TrashIcon } from "./icons";

export default function Auth({ onDone }: { onDone: (email: string) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ email: string }>(`/auth/${mode}`, { method: "POST", body: JSON.stringify({ email, password }) });
      onDone(r.email);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-5xl items-center gap-12 px-6 py-12 md:grid-cols-2">
      <section className="animate-rise">
        <div className="mb-6 flex items-center gap-2.5">
          <Logo className="h-9 w-9" />
          <span className="text-xl font-bold tracking-tight">DocChat</span>
        </div>
        <h1 className="text-4xl font-bold leading-tight tracking-tight md:text-5xl">
          Ask your documents.
          <br />
          <span className="bg-gradient-to-r from-brand-600 to-amber-500 bg-clip-text text-transparent">Get answers with receipts.</span>
        </h1>
        <p className="mt-4 max-w-md text-ink-600">
          Upload contracts, policies and reports. Every answer quotes the exact passage it came from, or says it doesn't know.
        </p>
        <ul className="mt-8 space-y-3 text-sm text-ink-600">
          {[
            [QuoteIcon, "Every claim is checked against the source text before you see it"],
            [ShieldIcon, "Your files are private to your account, always"],
            [TrashIcon, "Delete means gone: text, embeddings and related answers"],
          ].map(([I, t], i) => (
            <li key={i} className="flex items-center gap-3">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
                {(I as any)({ className: "h-4 w-4" })}
              </span>
              {t as string}
            </li>
          ))}
        </ul>
      </section>

      <form onSubmit={submit} className="card animate-rise space-y-4 p-7" style={{ animationDelay: ".08s" }}>
        <div className="flex rounded-xl bg-ink-100 p-1 text-sm font-semibold">
          {(["signup", "login"] as const).map((m) => (
            <button
              type="button"
              key={m}
              onClick={() => { setMode(m); setErr(""); }}
              className={`flex-1 rounded-lg py-2 transition ${mode === m ? "bg-white shadow-sm text-ink-900" : "text-ink-400"}`}
            >
              {m === "signup" ? "Create account" : "Sign in"}
            </button>
          ))}
        </div>
        <label className="block text-sm font-medium">
          Email
          <input className="input mt-1.5" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input className="input mt-1.5" type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
        </label>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
