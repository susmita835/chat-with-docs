"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Doc, type QA } from "@/lib/api";
import Documents from "./Documents";
import Chat from "./Chat";
import { Logo, LogoutIcon } from "./icons";

export default function Workspace({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [history, setHistory] = useState<QA[]>([]);
  const [toast, setToast] = useState("");
  const timer = useRef<any>();

  const flash = useCallback((m: string) => {
    setToast(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 4500);
  }, []);

  const loadDocs = useCallback(() => api<Doc[]>("/documents").then(setDocs).catch(() => {}), []);
  const loadHistory = useCallback(() => api<QA[]>("/history").then(setHistory).catch(() => {}), []);

  useEffect(() => {
    loadDocs();
    loadHistory();
  }, [loadDocs, loadHistory]);

  // Poll while anything is processing.
  const processing = docs.some((d) => d.status === "processing");
  useEffect(() => {
    if (!processing) return;
    const t = setInterval(loadDocs, 1500);
    return () => clearInterval(t);
  }, [processing, loadDocs]);

  async function signOut() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    onSignOut();
  }

  const ready = docs.filter((d) => d.status === "ready").length;

  return (
    <div className="mx-auto flex h-screen max-w-7xl flex-col gap-4 p-4 md:p-6">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Logo className="h-8 w-8" />
          <span className="text-lg font-bold tracking-tight">DocChat</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-ink-600">
          <span className="hidden rounded-full bg-white/70 px-3 py-1.5 sm:inline">{email}</span>
          <button className="btn-ghost !px-3 !py-2" onClick={signOut}>
            <LogoutIcon className="h-4 w-4" /> Sign out
          </button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[340px_1fr]">
        <Documents docs={docs} reload={loadDocs} flash={flash} onDeleted={loadHistory} />
        <Chat history={history} setHistory={setHistory} ready={ready} total={docs.length} flash={flash} />
      </div>

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-rise rounded-xl bg-ink-900 px-4 py-2.5 text-sm text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
