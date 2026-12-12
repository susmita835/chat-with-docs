import test from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Spawns a real server on a scratch DB and exercises auth, isolation, versioning and deletion.
const PORT = 4311;
const base = `http://localhost:${PORT}/api`;
let srv: ChildProcess;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "docchat-"));

test.before(async () => {
  srv = spawn("npx", ["tsx", "src/index.ts"], { env: { ...process.env, PORT: String(PORT), DATA_DIR: dir }, shell: true, stdio: "ignore" });
  for (let i = 0; i < 180; i++) {
    try { if ((await fetch(`${base}/health`)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("server did not start");
});
test.after(() => { if (srv.pid) spawn("taskkill", ["/pid", String(srv.pid), "/T", "/F"], { shell: true, stdio: "ignore" }); });

async function signup(email: string) {
  const r = await fetch(`${base}/auth/signup`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "password123" }) });
  assert.equal(r.status, 200);
  return r.headers.get("set-cookie")!.split(";")[0];
}
const call = (cookie: string, p: string, init: RequestInit = {}) => fetch(base + p, { ...init, headers: { cookie, ...(init.headers as any) } });
async function upload(cookie: string, name: string, text: string) {
  const fd = new FormData();
  fd.append("file", new Blob([text]), name);
  return call(cookie, "/documents", { method: "POST", body: fd });
}
async function waitReady(cookie: string, id: number) {
  for (let i = 0; i < 120; i++) {
    const docs = (await (await call(cookie, "/documents")).json()) as any[];
    const d = docs.find((x) => x.id === id);
    if (d && d.status !== "processing") return d;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("timeout");
}

test("auth required", async () => {
  assert.equal((await fetch(`${base}/documents`)).status, 401);
});

test("isolation, versioning, delete", { timeout: 240_000 }, async () => {
  const a = await signup("a@example.com");
  const b = await signup("b@example.com");

  const r1 = await upload(a, "policy.txt", "Refund window is 14 days for all orders placed online.");
  const d1 = (await r1.json()) as any;
  assert.equal(d1.version, 1);
  assert.equal((await waitReady(a, d1.id)).status, "ready");

  // duplicate content rejected
  assert.equal((await upload(a, "copy.txt", "Refund window is 14 days for all orders placed online.")).status, 409);

  // B cannot see or delete A's document
  assert.deepEqual(await (await call(b, "/documents")).json(), []);
  assert.equal((await call(b, `/documents/${d1.id}`, { method: "DELETE" })).status, 404);

  // New version replaces old one
  const d2 = (await (await upload(a, "Policy.txt", "Refund window is 30 days for all orders placed online.")).json()) as any;
  assert.equal(d2.version, 2);
  await waitReady(a, d2.id);
  const list = (await (await call(a, "/documents")).json()) as any[];
  assert.deepEqual(list.map((d) => d.id), [d2.id]);

  // Delete is real
  assert.equal((await call(a, `/documents/${d2.id}`, { method: "DELETE" })).status, 200);
  assert.deepEqual(await (await call(a, "/documents")).json(), []);
});

test("rejects mismatched content", async () => {
  const a = await signup("c@example.com");
  const fd = new FormData();
  fd.append("file", new Blob(["not a pdf"]), "fake.pdf");
  assert.equal((await call(a, "/documents", { method: "POST", body: fd })).status, 400);
});
