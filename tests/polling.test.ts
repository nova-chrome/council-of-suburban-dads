import assert from "node:assert/strict";
import { test } from "node:test";
import type { PublicSession } from "../src/session";
import { councilPollDelay } from "../src/polling";

const now = 100_000;
function meeting(patch: Partial<PublicSession> = {}): PublicSession {
  return {
    id: "polling-test", topic: "grilling", status: "awaiting_cue", mode: "scripted",
    winner: "hank", verdict: "A verdict", candidates: [{ dadId: "hank", setup: "Why?" }],
    setup: "Why?", punchline: null, cuedAt: null, revealAt: null, expiresAt: now + 600_000,
    createdAt: now - 30_000, updatedAt: now, rating: null, error: null,
    workflow: { archivedEvents: 1, evaluation: { variant: "craft", status: "awaiting-reaction" } },
    minutes: [], ...patch,
  };
}

test("human waits use a slower poll while active work stays responsive", () => {
  assert.equal(councilPollDelay(meeting(), now), 10_000);
  assert.equal(councilPollDelay(meeting({ cuedAt: now }), now), 1500);
  for (const status of ["queued", "gathering", "judging", "countdown"] as const) {
    assert.equal(councilPollDelay(meeting({ status }), now), 1500);
  }
  assert.equal(councilPollDelay(meeting(), now, false), null);
});

test("cancelled, expired, and failed meetings stop despite an unfinished experiment", () => {
  for (const status of ["cancelled", "expired", "failed"] as const) {
    assert.equal(councilPollDelay(meeting({ status }), now), null, status);
  }
  const cancelled = meeting({ status: "cancelled", workflow: { archivedEvents: 0, evaluation: { variant: "heart", status: "awaiting-reaction" } } });
  assert.equal(councilPollDelay(cancelled, now), 5000);
  assert.equal(councilPollDelay(cancelled, now + 15_001), null);
});

test("revealed meetings wait for the score but never poll forever", () => {
  const revealed = meeting({ status: "revealed", revealAt: now - 1000 });
  assert.equal(councilPollDelay(revealed, now), 5000);
  assert.equal(councilPollDelay(revealed, now + 180_000), null);
  revealed.workflow.evaluation!.status = "scored";
  assert.equal(councilPollDelay(revealed, now), null);
  revealed.workflow.archivedEvents = 0;
  assert.equal(councilPollDelay(revealed, now), 5000);
  assert.equal(councilPollDelay(revealed, now + 30_000), null);
});
