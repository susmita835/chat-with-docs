"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import Auth from "@/components/Auth";
import Workspace from "@/components/Workspace";

export default function Home() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    api<{ email: string }>("/auth/me")
      .then((u) => setEmail(u.email))
      .catch(() => setEmail(null));
  }, []);

  if (email === undefined)
    return <div className="grid h-screen place-items-center text-ink-400 text-sm">Loading…</div>;
  if (email === null) return <Auth onDone={setEmail} />;
  return <Workspace email={email} onSignOut={() => setEmail(null)} />;
}
