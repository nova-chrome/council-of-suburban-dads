import type { PublicSession } from "./session";

export const terminal = new Set(["revealed", "cancelled", "expired", "failed"]);

// Keep human waits inexpensive, and bound tail polling if a child run stops.
export function councilPollDelay(session: PublicSession | null, now: number, visible = true): number | null {
  if (!visible) return null;
  if (!session) return 700;
  const archivePending = (session.workflow.archivedEvents ?? 0) < session.candidates.length;

  if (session.status === "revealed") {
    const sinceReveal = now - (session.revealAt ?? session.updatedAt);
    const awaitingScore = session.workflow.evaluation?.status === "awaiting-reaction";
    return (awaitingScore && sinceReveal < 180_000) || (archivePending && sinceReveal < 30_000)
      ? 5000 : null;
  }
  if (terminal.has(session.status)) {
    // Cancellation/expiry can leave an experiment awaiting-reaction forever.
    // Only give the clerk a short window to finish existing submission records.
    return archivePending && now - session.updatedAt < 15_000 ? 5000 : null;
  }
  return session.status === "awaiting_cue" && session.cuedAt === null ? 10_000 : 1500;
}
