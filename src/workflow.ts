import type { PublicSession } from "./session";

export type ProofState = "Exercised" | "Configured" | "Pending";
export function workflowProof(session: PublicSession | null) {
  const w = session?.workflow;
  const started = Boolean(w?.runControls);
  const submitted = session?.candidates.length ?? 0;
  const used = (condition: boolean, otherwise: ProofState = "Pending"): ProofState => condition ? "Exercised" : otherwise;
  return [
    { name: "Durable steps", description: "The meeting and submissions are checkpointed on the server.", state: used(started) },
    { name: "Fail fast", description: "Try a forbidden agenda below. A permanent error stops it before any dad submits.", state: used(Boolean(w?.rejectedAgenda), "Configured") },
    { name: "Invoke", description: "Bobby judges all three submissions in an independent child run.", state: used(Boolean(session?.verdict)) },
    { name: "Wait for event", description: "The winning dad waits for your Why. Reopening the saved link preserves the meeting.", state: used(Boolean(session?.verdict)) },
    { name: "Sleep + cancel", description: session?.status === "cancelled" ? "Cancellation adjourned this meeting and kept the punchline private." : "Ask why for a three-second durable pause. Please don’t cancels delivery.", state: used(Boolean(session && ["countdown", "revealed", "cancelled"].includes(session.status))) },
    { name: "Concurrency keys", description: "One executing joke-writing step per visitor. Compare overlapping meetings in Inngest; a human wait holds no visitor lane.", state: "Configured" as ProofState },
    { name: "Throttling", description: "At most three dad runs start per six seconds. Overlapping meetings expose the throttle in Inngest.", state: "Configured" as ProofState },
    { name: "Debounce", description: `Revise the agenda during its three-second quiet period. Started revision: ${w?.startedRevision ?? "not started"}.`, state: used((w?.startedRevision ?? 0) > 1, "Configured") },
    { name: "Fan-out", description: `${submitted} of 3 independent dad submissions received. Each dad has a separate run and retries.`, state: used(submitted === 3) },
    { name: "Priority", description: `${w?.tier === "vip" ? "VIP chair: +120 seconds of queue priority." : "The good folding chair grants +120 seconds of queue priority."} Compare queued runs in Inngest; a fast result alone does not prove ordering.`, state: "Configured" as ProofState },
    { name: "Batching", description: `${w?.archivedEvents ?? 0} submission records archived; batches hold up to three records.`, state: used((w?.archivedEvents ?? 0) >= 3) },
    { name: "Agent Evals", description: w?.evaluation ? `${w.evaluation.variant} policy · ${w.evaluation.status}. Your first reaction becomes the attributed experiment score.` : "Inngest selects craft or heart. Hear the joke and rate it to complete the score receipt.", state: used(w?.evaluation?.status === "scored") },
  ];
}

export const meetingStages = ["Set the agenda", "Three submissions", "Bobby’s ruling", "Your cue", "Punchline & score"] as const;
export function meetingStage(session: PublicSession | null) {
  if (!session || session.status === "queued") return 0;
  if (session.status === "gathering") return 1;
  if (session.status === "judging") return 2;
  if (session.status === "awaiting_cue") return 3;
  if (session.status === "countdown" || session.status === "revealed") return 4;
  // Ended meetings keep their last reached stage rather than pretending to finish.
  if (session.revealAt) return 4;
  if (session.verdict) return 3;
  return session.candidates.length ? 1 : 0;
}
