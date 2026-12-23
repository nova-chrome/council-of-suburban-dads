import type { PublicSession } from "../session";
import { meetingStage, meetingStages } from "../workflow";

export default function WorkflowProgress({ session }: { session: PublicSession | null }) {
  const current = meetingStage(session);
  const stopped = Boolean(session && ["failed", "cancelled", "expired"].includes(session.status));
  const complete = session?.status === "revealed" && session.workflow.evaluation?.status === "scored";
  return (
    <nav className="workflow-progress" aria-label="Meeting progress">
      <ol>
        {meetingStages.map((label, index) => (
          <li key={label} data-state={index < current || complete ? "done" : index === current ? stopped ? "stopped" : "current" : "waiting"} aria-current={index === current && !complete ? "step" : undefined}>
            <span aria-hidden="true">{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
    </nav>
  );
}
