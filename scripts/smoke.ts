import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const origin = process.env.COUNCIL_ORIGIN ?? "http://127.0.0.1:3210";
type Session = {
  id: string; status: string; winner: string; verdict: string; punchline: string | null;
  candidates: { dadId: string; setup: string; punchline?: string }[];
  rating: number | null; cuedAt: number | null; topic: string; workflow: { startedRevision?: number; archivedEvents?: number; rejectedAgenda?: boolean; judging?: { style: string; scores: { dadId: string; score: number }[] }; evaluation?: { status: string; variant: string } };
};
async function api(path: string, body?: unknown): Promise<Session> {
  const response = await fetch(origin + path, body === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  assert.ok(response.ok, `${path}: ${response.status} ${response.ok ? "" : await response.text()}`);
  return response.json() as Promise<Session>;
}
async function wait(id: string, status: string) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const session = await api(`/api/sessions/${id}`);
    if (session.status === status) return session;
    assert.ok(!["failed", "expired", "cancelled"].includes(session.status), `Unexpected ${session.status}`);
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error(`Meeting ${id} did not reach ${status}.`);
}
async function create(topic = "lawnmowers") { return api("/api/sessions", { requestId: randomUUID(), topic }); }

const invalid = await fetch(origin + "/api/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic: "propane" }) });
assert.equal(invalid.status, 400);
console.log("PASS rejects unsupported topics");

const first = await create("grilling");
const ready = await wait(first.id, "awaiting_cue");
assert.equal(ready.candidates.length, 3);
assert.ok(ready.workflow.judging, "Bobby must publish a score receipt");
assert.equal(ready.workflow.judging.scores.length, 3);
assert.equal(ready.workflow.judging.scores[0].dadId, ready.winner);
assert.equal(ready.winner, ready.workflow.judging.style === "craft" ? "dale" : "bill");
assert.equal(ready.punchline, null);
assert.ok(ready.candidates.every(candidate => candidate.punchline === undefined));
assert.equal((await api(`/api/sessions/${first.id}`)).status, "awaiting_cue");
console.log("PASS three real child runs, text-based judging and scorecard, refresh, and punchline privacy");
await api(`/api/sessions/${first.id}/cue`, {});
await api(`/api/sessions/${first.id}/cue`, {});
const delivered = await wait(first.id, "revealed");
assert.ok(delivered.punchline);
assert.equal((await api(`/api/sessions/${first.id}/rating`, { rating: 3 })).rating, 3);
assert.equal((await api(`/api/sessions/${first.id}`)).rating, 3);
const scoreDeadline = Date.now() + 20_000;
let scored = await api(`/api/sessions/${first.id}`);
while (scored.workflow.evaluation?.status !== "scored" && Date.now() < scoreDeadline) {
  await new Promise(resolve => setTimeout(resolve, 500));
  scored = await api(`/api/sessions/${first.id}`);
}
assert.equal(scored.workflow.evaluation?.status, "scored");
assert.equal(scored.workflow.archivedEvents, 3);
console.log("PASS cue, durable pause, punchline release, batched audit, and attributed Agent Eval");

const [cancelled, unaffected] = await Promise.all([create(), create()]);
await Promise.all([wait(cancelled.id, "awaiting_cue"), wait(unaffected.id, "awaiting_cue")]);
await api(`/api/sessions/${cancelled.id}/cue`, {});
await wait(cancelled.id, "countdown");
await api(`/api/sessions/${cancelled.id}/cancel`, {});
await new Promise(resolve => setTimeout(resolve, 3600));
const stopped = await api(`/api/sessions/${cancelled.id}`);
assert.equal(stopped.status, "cancelled"); assert.equal(stopped.punchline, null);
assert.equal((await api(`/api/sessions/${unaffected.id}`)).status, "awaiting_cue");
await api(`/api/sessions/${unaffected.id}/cancel`, {});
console.log("PASS cancellation during countdown blocks reveal and leaves another meeting unaffected");
const revised = await create();
await api(`/api/sessions/${revised.id}/topic`, { topic: "grilling" });
await api(`/api/sessions/${revised.id}/topic`, { topic: "thermostats" });
const latest = await wait(revised.id, "awaiting_cue");
assert.equal(latest.topic, "thermostats");
assert.equal(latest.workflow.startedRevision, 3);
assert.equal(latest.candidates.length, 3);
await api(`/api/sessions/${revised.id}/cancel`, {});
console.log("PASS debounce keeps the final revision and produces exactly three candidates");

const rejected = await api("/api/sessions", { requestId: randomUUID(), scenario: "invalid-agenda" });
const failDeadline = Date.now() + 20_000;
let failed = await api(`/api/sessions/${rejected.id}`);
while (failed.status !== "failed" && Date.now() < failDeadline) {
  await new Promise(resolve => setTimeout(resolve, 500));
  failed = await api(`/api/sessions/${rejected.id}`);
}
assert.equal(failed.status, "failed");
assert.equal(failed.candidates.length, 0);
assert.equal(failed.workflow.rejectedAgenda, true);
console.log("PASS NonRetriableError rejects a forbidden agenda without dad submissions");
console.log("All live Inngest smoke checks passed.");
