import type { CouncilStore } from "./store";
import type { JokeScore } from "./judging";

export type PublicSession = Omit<
  ReturnType<CouncilStore["publicSession"]>,
  "workflow" | "minutes"
> & {
  workflow: {
    runControls?: unknown;
    revision?: number;
    startedRevision?: number;
    tier?: "regular" | "vip";
    archivedEvents?: number;
    rejectedAgenda?: boolean;
    judging?: { style: "craft" | "heart"; scores: JokeScore[] };
    evaluation?: { variant: string; status: string };
  };
  minutes: { key: string; text: string; createdAt: number }[];
};
