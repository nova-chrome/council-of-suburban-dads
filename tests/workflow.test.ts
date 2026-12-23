import assert from "node:assert/strict";
import { test } from "node:test";
import type { PublicSession } from "../src/session";
import { meetingStage, workflowProof } from "../src/workflow";

const meeting = (patch: Partial<PublicSession> = {}): PublicSession => ({
  id: "receipt-test", topic: "grilling", status: "queued", mode: "scripted",
  winner: null, verdict: null, candidates: [], setup: null, punchline: null,
  cuedAt: null, revealAt: null, expiresAt: null, createdAt: 0, updatedAt: 0,
  rating: null, error: null, workflow: {}, minutes: [], ...patch,
});

test("configured queues are never presented as proven by an ordinary run", () => {
  const rows = workflowProof(meeting({ status: "revealed", verdict: "A verdict", workflow: { runControls: {}, archivedEvents: 3, evaluation: { variant: "craft", status: "scored" } } }));
  for (const name of ["Priority", "Concurrency keys", "Throttling", "Fail fast", "Debounce"]) {
    assert.equal(rows.find(row => row.name === name)?.state, "Configured", name);
  }
});

test("evaluation needs score acknowledgment and fail fast needs its own receipt", () => {
  const pending = meeting({ status: "failed", workflow: { evaluation: { variant: "heart", status: "awaiting-reaction" } } });
  assert.equal(workflowProof(pending).find(row => row.name === "Agent Evals")?.state, "Pending");
  assert.equal(workflowProof(pending).find(row => row.name === "Fail fast")?.state, "Configured");
  pending.workflow.rejectedAgenda = true;
  pending.workflow.evaluation!.status = "scored";
  pending.workflow.startedRevision = 2;
  for (const name of ["Fail fast", "Agent Evals", "Debounce"]) {
    assert.equal(workflowProof(pending).find(row => row.name === name)?.state, "Exercised");
  }
  assert.equal(workflowProof(null).length, 12);
});

test("cancelled and failed meetings do not advance to completed progress", () => {
  assert.equal(meetingStage(meeting({ status: "cancelled" })), 0);
  assert.equal(meetingStage(meeting({ status: "failed", candidates: [{ dadId: "hank", setup: "Why?" }] })), 1);
  assert.equal(meetingStage(meeting({ status: "cancelled", verdict: "A verdict" })), 3);
  assert.equal(meetingStage(meeting({ status: "revealed" })), 4);
});
