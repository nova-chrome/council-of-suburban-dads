import type { CouncilStore } from "./store";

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
    evaluation?: { variant: string; status: string };
  };
  minutes: { key: string; text: string; createdAt: number }[];
};
