import { eventType, staticSchema } from "inngest";
import type { DadId } from "./fixtures.js";

type SessionEvent = { requestId: string };
export const sessionRequested = eventType("council/session.requested", { schema: staticSchema<SessionEvent & { userId: string; tier: "regular" | "vip"; revision: number }>() });
export const dadRequested = eventType("council/dad.requested", { schema: staticSchema<SessionEvent & { dadId: DadId; userId: string; tier: "regular" | "vip" }>() });
export const dadSubmitted = eventType("council/dad.submitted", { schema: staticSchema<SessionEvent & { dadId: DadId }>() });
export const verdictRequested = eventType("council/verdict.requested", { schema: staticSchema<SessionEvent & { style: "craft" | "heart" }>() });
export const punchlineCued = eventType("council/punchline.cued", { schema: staticSchema<SessionEvent>() });
export const sessionCancelled = eventType("council/session.cancelled", { schema: staticSchema<SessionEvent>() });
export const verdictRated = eventType("council/verdict.rated", { schema: staticSchema<SessionEvent & { rating: number }>() });
export const activityRecorded = eventType("council/activity.recorded", { schema: staticSchema<SessionEvent & { key: string; text: string }>() });
