import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const origin = process.env.COUNCIL_ORIGIN ?? "http://127.0.0.1:3210";
const headers = { "content-type": "application/json", cookie: `council_visitor=${randomUUID()}` };
type Session = { id: string; status: string; candidates: unknown[]; workflow: { userId: string } };
const ids: string[] = [];
async function request(path: string, body?: unknown): Promise<Session> {
  const response = await fetch(origin + path, { headers, ...(body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }) });
  assert.ok(response.ok, `${response.status} ${await response.clone().text()}`);
  return response.json() as Promise<Session>;
}
async function ready(id: string) {
  const deadline = Date.now() + 40_000;
  while (Date.now() < deadline) {
    const session = await request(`/api/sessions/${id}`);
    if (session.status === "awaiting_cue") return session;
    assert.ok(!["failed", "expired", "cancelled"].includes(session.status), session.status);
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error("A meeting waited behind another meeting's human cue.");
}
try {
  const first = await request("/api/sessions", { topic: "lawnmowers" }); ids.push(first.id);
  await ready(first.id);
  const second = await request("/api/sessions", { topic: "grilling" }); ids.push(second.id);
  const next = await ready(second.id);
  assert.equal(first.workflow.userId, next.workflow.userId);
  assert.equal(next.candidates.length, 3);
  assert.equal((await request(`/api/sessions/${first.id}`)).status, "awaiting_cue");
  console.log("PASS same browser: a second meeting finishes judging while the first waits for Why.");
} finally {
  for (const id of ids) await request(`/api/sessions/${id}/cancel`, {}).catch(() => {});
}
