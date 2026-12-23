import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { CouncilStore } from "../src/store.js";
import { dadIds, fixedVerdict, jokes } from "../src/fixtures.js";

const stores: CouncilStore[] = [];
function fresh() { const store = new CouncilStore(":memory:"); stores.push(store); return store; }
afterEach(() => { for (const store of stores.splice(0)) store.close(); });
function ready(store: CouncilStore, id: string) {
  store.create(id, "lawnmowers"); store.start(id);
  for (const dad of dadIds) store.saveCandidate(id, jokes[dad]);
  store.judging(id); store.verdict(id, fixedVerdict.winner, fixedVerdict.text, 120_000);
}

test("public state withholds every punchline until the server releases it", () => {
  const store = fresh(); ready(store, "privacy-case");
  let result = JSON.stringify(store.publicSession("privacy-case"));
  for (const joke of Object.values(jokes)) assert.ok(!result.includes(joke.punchline));
  store.cue("privacy-case"); store.beginCountdown("privacy-case", -1); store.reveal("privacy-case");
  result = JSON.stringify(store.publicSession("privacy-case"));
  for (const joke of Object.values(jokes)) assert.ok(result.includes(joke.punchline));
});

test("cancellation wins against a late reveal and is isolated to one meeting", () => {
  const store = fresh(); ready(store, "cancel-case"); ready(store, "other-case");
  store.cue("cancel-case"); store.beginCountdown("cancel-case", -1); store.cancel("cancel-case");
  assert.equal(store.reveal("cancel-case").status, "cancelled");
  assert.equal(store.publicSession("cancel-case").punchline, null);
  assert.equal(store.publicSession("other-case").status, "awaiting_cue");
  assert.throws(() => store.cue("cancel-case"));
});

test("replayed submissions, minutes, and cue actions are idempotent", () => {
  const store = fresh(); ready(store, "duplicate-case");
  store.create("duplicate-case", "lawnmowers");
  store.saveCandidate("duplicate-case", jokes.hank);
  store.cue("duplicate-case"); store.cue("duplicate-case");
  assert.equal(store.candidates("duplicate-case").length, 3);
  assert.equal(store.pendingEvents().filter(item => item.name === "council/punchline.cued").length, 1);
  assert.equal(store.publicSession("duplicate-case").minutes.filter(item => item.key === "cued").length, 1);
});

test("ratings require delivery and only the first reaction can score the experiment", () => {
  const store = fresh(); ready(store, "rating-case");
  assert.throws(() => store.rate("rating-case", 5));
  store.cue("rating-case"); store.beginCountdown("rating-case", -1); store.reveal("rating-case");
  assert.throws(() => store.rate("rating-case", 4));
  store.rate("rating-case", 3); store.rate("rating-case", 3);
  assert.throws(() => store.rate("rating-case", 5));
  assert.equal(store.publicSession("rating-case").rating, 3);
  assert.equal(store.publicSession("rating-case").minutes.filter(item => item.key === "rated").length, 1);
});

test("an unanswered meeting expires, while a persisted early cue survives", () => {
  const store = fresh(); ready(store, "expire-case"); ready(store, "early-cue-case");
  assert.equal(store.expire("expire-case").status, "expired");
  store.cue("early-cue-case");
  assert.equal(store.expire("early-cue-case").status, "awaiting_cue");
  assert.equal(store.beginCountdown("early-cue-case", 3000).status, "countdown");
});

test("the durable outbox retains actions until acknowledged", () => {
  const store = fresh(); store.create("outbox-case", "lawnmowers");
  const [event] = store.pendingEvents();
  assert.equal(event.name, "council/session.requested");
  store.acknowledgeEvent(event.id);
  assert.equal(store.pendingEvents().length, 0);
});


test("revisions preserve visitor lanes and only queued agendas can change", () => {
  const store = fresh();
  store.create("revision-case", "lawnmowers", { userId: "visitor-one", tier: "vip" });
  store.revise("revision-case", "grilling");
  store.revise("revision-case", "thermostats");
  assert.equal(store.get("revision-case").topic, "thermostats");
  assert.equal(store.metadata("revision-case").revision, 3);
  const events = store.pendingEvents().map(item => JSON.parse(item.payload));
  assert.deepEqual(events.map(item => item.revision), [1, 2, 3]);
  assert.ok(events.every(item => item.userId === "visitor-one" && item.tier === "vip"));
  store.start("revision-case");
  assert.throws(() => store.revise("revision-case", "lawnmowers"));
});

test("cloud snapshots restore candidates, outbox, and idempotent batches", () => {
  const first = fresh(); ready(first, "snapshot-case");
  const second = fresh(); second.restore(first.snapshot("snapshot-case"));
  assert.deepEqual(second.publicSession("snapshot-case"), first.publicSession("snapshot-case"));
  const batch = [{ key: "audit-hank", text: "Hank archived" }, { key: "audit-dale", text: "Dale archived" }];
  second.archive("snapshot-case", batch); second.archive("snapshot-case", batch);
  assert.equal(second.metadata("snapshot-case").archivedEvents, 2);
  assert.equal(second.publicSession("snapshot-case").minutes.filter(item => item.key === "batched-audit").length, 1);
});

test("resuming a saved meeting ignores failures from superseded requests", () => {
  const store = fresh();
  store.create("resume-case", "lawnmowers", { userId: "visitor-one", tier: "vip" });
  store.failCurrentRevision("resume-case", 1, "Old callback was unreachable.");
  assert.equal(store.get("resume-case").status, "failed");
  const resumed = store.retry("resume-case");
  assert.equal(resumed.status, "queued");
  assert.equal(resumed.error, null);
  assert.equal(resumed.workflow.revision, 2);
  store.start("resume-case");
  store.failCurrentRevision("resume-case", 1, "A delayed old failure arrived.");
  assert.equal(store.get("resume-case").status, "gathering");
  const latest = JSON.parse(store.pendingEvents().at(-1)!.payload);
  assert.deepEqual(latest, { requestId: "resume-case", userId: "visitor-one", tier: "vip", revision: 2 });
  assert.throws(() => store.retry("resume-case"));
});

test("resuming never reopens a cancelled or delivered meeting", () => {
  const store = fresh(); ready(store, "ended-case");
  store.cancel("ended-case");
  assert.throws(() => store.retry("ended-case"));
  assert.equal(store.publicSession("ended-case").punchline, null);
});

test("an expired human wait is visible even if the workflow server lost the run", () => {
  const store = fresh(); ready(store, "lost-run-case");
  store.db.prepare("UPDATE sessions SET expires_at = ? WHERE id = ?").run(Date.now() - 1000, "lost-run-case");
  assert.equal(store.publicSession("lost-run-case").status, "expired");
  assert.equal(store.get("lost-run-case").status, "expired");
  assert.equal(store.publicSession("lost-run-case").punchline, null);
  assert.throws(() => store.cue("lost-run-case"));
});

test("a new local engine marks interrupted meetings recoverable, while hot reloads do not", () => {
  const store = fresh();
  store.recoverLocalEngine("engine-a");
  ready(store, "restart-case");
  assert.equal(store.recoverLocalEngine("engine-a"), 0);
  assert.equal(store.get("restart-case").status, "awaiting_cue");
  assert.equal(store.recoverLocalEngine("engine-b"), 1);
  assert.equal(store.get("restart-case").status, "failed");
  assert.match(store.get("restart-case").error!, /restarted/);
  assert.equal(store.retry("restart-case").status, "queued");
  assert.equal(store.candidates("restart-case").length, 3);
  assert.equal(store.recoverLocalEngine("engine-b"), 0);
  assert.equal(store.get("restart-case").status, "queued");
});
