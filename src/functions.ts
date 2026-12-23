import { experiment, NonRetriableError } from "inngest";
import { activityRecorded, dadRequested, dadSubmitted, punchlineCued, sessionCancelled, sessionRequested, verdictRated, verdictRequested } from "./events";
import { dadIds, topicJokes, topics, type Topic } from "./fixtures";
import { judgeSubmissions } from "./judging";
import { inngest, store } from "./runtime";

const cueTimeout = Math.max(1000, Number(process.env.COUNCIL_CUE_TIMEOUT_MS) || 600_000);
const cancellation = [{ event: sessionCancelled, match: "data.requestId" }];

export const writeDadJoke = inngest.createFunction(
  {
    id: "write-dad-joke", triggers: [dadRequested], retries: 2, cancelOn: cancellation,
    throttle: { limit: 3, period: "6s", burst: 3 },
    concurrency: [{ limit: 5 }, { limit: 1, key: "event.data.userId" }],
    priority: { run: "event.data.tier == 'vip' ? 120 : 0" },
    onFailure: async ({ event }) => { await store.fail(event.data.event.data.requestId, "A dad could not submit his joke. Convene another meeting."); },
  },
  async ({ event, step }) => {
    const { requestId, dadId } = event.data;
    await step.sleep("prepare-joke", `${dadIds.indexOf(dadId) + 1}s`);
    const saved = await step.run("submit-joke", async () => {
      if (!dadIds.includes(dadId)) throw new NonRetriableError("Unknown council member.");
      const current = await store.get(requestId);
      if (!topics.includes(current.topic as Topic)) throw new NonRetriableError("This agenda is outside the council's jurisdiction.");
      return store.saveCandidate(requestId, topicJokes[current.topic as Topic][dadId]);
    });
    if (!saved) return { status: "cancelled" };
    await step.sendEvent("announce-submission", [
      { name: dadSubmitted.name, data: { requestId, dadId } },
      { name: activityRecorded.name, data: { requestId, key: `audit-submitted-${dadId}`, text: `${dadId[0].toUpperCase() + dadId.slice(1)}'s submission was filed by the council clerk.` } },
    ]);
    return { dadId };
  },
);

export const judgeJokes = inngest.createFunction(
  { id: "bobby-judges-jokes", triggers: [verdictRequested], retries: 2, cancelOn: cancellation },
  async ({ event, step }) => {
    await step.sleep("consider-the-council", "1s");
    return step.run("record-bobbys-verdict", async () => {
      const id = event.data.requestId;
      if (!(await store.active(id))) return null;
      const candidates = await store.candidates(id);
      if (candidates.length !== 3) throw new NonRetriableError("Bobby needs all three submissions.");
      const verdict = judgeSubmissions(candidates, event.data.style);
      await store.setMetadata(id, "judgingStyle", event.data.style);
      await store.setMetadata(id, "judging", { style: event.data.style, scores: verdict.scores });
      await store.verdict(id, verdict.winner, verdict.text, cueTimeout);
      return verdict;
    });
  },
);

export const archiveActivity = inngest.createFunction(
  {
    id: "batch-meeting-minutes", triggers: [activityRecorded],
    batchEvents: { maxSize: 3, timeout: "5s", key: "event.data.requestId" }, retries: 3,
  },
  async ({ events, step }) => step.run("file-meeting-minutes-together", () => store.archive(events[0].data.requestId, events.map(event => ({ key: event.data.key, text: event.data.text })))),
);

export const conveneCouncil = inngest.createFunction(
  {
    id: "convene-council", triggers: [sessionRequested], retries: 2,
    debounce: { key: "event.data.requestId", period: "3s", timeout: "10s" },
    concurrency: 5,
    priority: { run: "event.data.tier == 'vip' ? 120 : 0" },
    cancelOn: cancellation,
    onFailure: async ({ event }) => {
      const request = event.data.event.data;
      await store.failCurrentRevision(request.requestId, request.revision, "The council could not finish this meeting. Resume it or convene another council to try again.");
    },
  },
  async ({ event, step, group, runId }) => {
    const id = event.data.requestId;
    const active = await step.run("open-meeting", async () => {
      const current = await store.get(id);
      if (Number((await store.metadata(id)).revision) !== event.data.revision) return false;
      if (!topics.includes(current.topic as Topic)) {
        await store.setMetadata(id, "rejectedAgenda", true);
        throw new NonRetriableError("Unsupported agenda: the council will not retry it.");
      }
      await store.setMetadata(id, "startedRevision", event.data.revision);
      await store.setMetadata(id, "runControls", { keyedConcurrency: true, priority: event.data.tier, debounce: "3s" });
      return store.start(id);
    });
    if (!active) return { status: "cancelled" };

    await step.sendEvent("send-agenda-to-every-dad", dadIds.map(dadId => ({ name: dadRequested.name, data: { requestId: id, dadId, userId: event.data.userId, tier: event.data.tier } })));
    for (let attempt = 0; ; attempt++) {
      const state = await step.run(`count-submissions-${attempt}`, async () => ({ active: await store.active(id), count: (await store.candidates(id)).length }));
      if (!state.active) return { status: "adjourned" };
      if (state.count === 3) break;
      if (attempt >= 60) throw new NonRetriableError("The dads missed their submission deadline.");
      await step.waitForEvent(`wait-for-dad-${attempt}`, { event: dadSubmitted, match: "data.requestId", timeout: "2s" });
    }
    if (!(await step.run("give-bobby-the-floor", () => store.judging(id)))) return { status: "cancelled" };

    const { result, variant, experimentRef } = await group.experiment("bobbys-judging-style-v2", {
      variants: {
        craft: () => step.invoke("ask-craft-bobby", { function: judgeJokes, data: { requestId: id, style: "craft" } }),
        heart: () => step.invoke("ask-heart-bobby", { function: judgeJokes, data: { requestId: id, style: "heart" } }),
      },
      select: experiment.weighted({ craft: 50, heart: 50 }),
    });
    if (!result) return { status: "cancelled" };
    await step.score("score-valid-verdict", { name: "eligible-winner", value: dadIds.includes(result.winner) });
    await step.run("remember-experiment", () => store.setMetadata(id, "evaluation", { variant, status: "awaiting-reaction" }));

    // Saved actions are rechecked after short event waits, including early clicks.
    for (let attempt = 0; ; attempt++) {
      const state = await step.run(`read-cue-${attempt}`, async () => {
        const current = await store.get(id);
        return { ...current, expired: current.expires_at !== null && current.expires_at <= Date.now() };
      });
      if (state.status !== "awaiting_cue") return { status: state.status };
      if (state.cued_at !== null) break;
      if (state.expired) return step.run("adjourn-unanswered-meeting", () => store.expire(id));
      await step.waitForEvent(`wait-for-why-${attempt}`, { event: punchlineCued, match: "data.requestId", timeout: "2s" });
    }

    const state = await step.run("start-dramatic-pause", () => store.beginCountdown(id, 3000));
    if (state.status !== "countdown" || !state.reveal_at) return { status: state.status };
    await step.sleepUntil("hold-for-punchline", new Date(state.reveal_at));
    const delivered = await step.run("deliver-punchline", () => store.reveal(id));
    if (delivered.status !== "revealed") return { status: delivered.status };

    for (let attempt = 0; attempt < 60; attempt++) {
      const rating = await step.run(`read-reaction-${attempt}`, async () => (await store.get(id)).rating);
      if (rating !== null) {
        await step.run("score-bobbys-experiment", () => inngest.score.experiment({ experiment: experimentRef, runId, name: "audience-reaction", value: rating / 5 }));
        await step.run("record-evaluation-receipt", () => store.setMetadata(id, "evaluation", { variant, status: "scored", value: rating / 5 }));
        return { status: "revealed", winner: result.winner, variant, rating };
      }
      await step.waitForEvent(`wait-for-reaction-${attempt}`, { event: verdictRated, match: "data.requestId", timeout: "2s" });
    }
    await step.run("close-unrated-evaluation", () => store.setMetadata(id, "evaluation", { variant, status: "unrated" }));
    return { status: "revealed", winner: result.winner, variant, rating: null };
  },
);

export const functions = [conveneCouncil, writeDadJoke, judgeJokes, archiveActivity];
