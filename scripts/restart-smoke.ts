import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, openSync, closeSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const port = 3212, devPort = 8297;
const origin = `http://127.0.0.1:${port}`;
mkdirSync(".data", { recursive: true });
const logPath = resolve(".data/restart-smoke.log"), log = openSync(logPath, "w");
const db = resolve(`.data/restart-${randomUUID()}.sqlite`);
let child: ChildProcess | undefined;
async function until(label: string, check: () => Promise<boolean>, timeout = 40_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await check()) return; } catch { /* Starting or replaying. */ }
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error(`${label}\n${readFileSync(logPath, "utf8").slice(-4500)}`);
}
async function start() {
  child = spawn(process.execPath, ["scripts/dev.mjs"], {
    env: { ...process.env, PORT: String(port), INNGEST_DEV_PORT: String(devPort), COUNCIL_DB_PATH: db, BLOB_READ_WRITE_TOKEN: "", VERCEL: "" },
    stdio: ["ignore", log, log],
  });
  await until("Dev Server did not start", async () => (await fetch(`http://127.0.0.1:${devPort}/dev`)).ok);
  await until("App did not start", async () => (await fetch(origin + "/api/health")).ok);
  assert.ok((await fetch(origin + "/api/inngest", { method: "PUT" })).ok);
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const current = child;
  const done = new Promise<void>(resolve => current.once("exit", () => resolve()));
  current.kill("SIGTERM");
  await done;
  child = undefined;
}
type State = { id: string; status: string; punchline: string | null };
async function state(id: string): Promise<State> { return (await fetch(`${origin}/api/sessions/${id}`)).json() as Promise<State>; }
let id: string | undefined;
try {
  await start();
  const response = await fetch(origin + "/api/sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ topic: "lawnmowers" }) });
  id = ((await response.json()) as State).id;
  await until("Meeting never reached its human wait", async () => (await state(id!)).status === "awaiting_cue");
  await stop();
  await start();
  assert.equal((await state(id)).status, "failed");
  assert.ok((await fetch(`${origin}/api/sessions/${id}/retry`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).ok);
  await until("Saved meeting could not recover after restart", async () => (await state(id!)).status === "awaiting_cue");
  assert.ok((await fetch(`${origin}/api/sessions/${id}/cue`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).ok);
  await until("Persisted workflow did not resume after restart", async () => (await state(id!)).status === "revealed");
  assert.ok((await state(id)).punchline);
  console.log("PASS actual Dev Server restart: interrupted meeting is recoverable, Resume starts a new revision, and the punchline is delivered.");
} finally {
  if (id && child) await fetch(`${origin}/api/sessions/${id}/cancel`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {});
  await stop(); closeSync(log);
}
