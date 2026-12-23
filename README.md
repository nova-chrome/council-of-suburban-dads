# Council of Suburban Dads

**Twelve Inngest primitives to deliver one dad joke.** Hank, Dale, and Bill submit jokes. Bobby chooses a winner. You ask “Why?” The winning dad takes a dramatic pause, unless you stop him first.

Built for [Inngest's 12 Days of Workflows](https://www.inngest.com/12-days-of-workflows). An unofficial fan project, not affiliated with King of the Hill or its creators.

## Try it

Public app: **https://council-of-suburban-dads.vercel.app**

1. Pick lawnmowers, grilling, or thermostats, then **Start a joke**. You have a three-second quiet period to change the topic and **Update topic**.
2. Three independent dad runs submit jokes. Bobby's experiment selects his “craft” or “heart” judging policy and invokes an independent judge function.
3. Ask the winning dad **Why?** using **Why? Hear the punchline** in the player, then wait for the three-second durable pause. You have ten minutes to give the cue. **Stop this joke** cancels the run and keeps every punchline private.
4. Rate Bobby's choice within two minutes. Inngest records the reaction against the selected experiment variant.
5. Follow the **Live workflow** beside the player. Open **Workflow inspector** for all twelve receipts, Bobby’s scorecard, meeting minutes, and the judge’s walkthrough. **Test a forbidden agenda** demonstrates a permanent workflow error.

The library contains nine scripted jokes across three topics. Bobby scores the actual submissions with two deterministic lexical policies: craft adds brevity, wordplay cues, and surprise; heart favors first-person stakes and self-deprecation, with smaller wordplay and surprise bonuses. All three dads can win: for example, craft selects Dale’s grilling submission. The scorecard shows each component and total; ties follow council order (Hank, Dale, Bill). This is an intentionally small text rubric, not an LLM or a general humor evaluator. Agent Evals runs a real experiment comparing the policies, with attributed audience scores. Scoring lives in [`src/judging.ts`](src/judging.ts). The control flow, queues, waits, cancellation, batching, persistence, and scores all run on the backend.

The lexical rubric uses the `bobbys-judging-style-v2` experiment group so earlier fixed-winner scores remain separate. The player has one set of controls that changes with the meeting: topic → wait → ask why → react → choose another joke. The illustration reflects the selected topic and VIP chair; its props are decorative. The live receipt labels each primitive **Exercised**, **Configured**, or **Pending**. Concurrency, throttling, and priority remain configured in the receipt: their runtime effects require overlapping runs and inspection in Inngest. A normal meeting does not claim to prove queue ordering. Debounce is exercised when a revised agenda actually starts; Agent Evals is exercised only after score acknowledgment.

## All twelve primitives

| Day | Primitive | Where it earns its place |
| --- | --- | --- |
| 1 | Durable steps | `open-meeting`, `submit-joke`, and `deliver-punchline` checkpoint state and work across retries. |
| 2 | Fail fast | `NonRetriableError` rejects agendas outside the council's jurisdiction and invalid submissions. The forbidden-agenda button exercises this branch. |
| 3 | Invoke | Bobby's selected judging policy uses `step.invoke()` to call `bobby-judges-jokes`, with its own retries. |
| 4 | Wait for event | `step.waitForEvent()` pauses for your cue; persisted actions close the early-click race. |
| 5 | Sleep and cancel | `step.sleepUntil()` holds the punchline. `cancelOn` matches the meeting ID; durable state also prevents a late reveal. |
| 6 | Concurrency keys | `write-dad-joke` allows one executing joke-writing step per visitor, with a total cap of five. Human waits do not reserve a visitor lane. |
| 7 | Throttling | `write-dad-joke` starts at most three runs per six seconds, with a burst of three; excess dads queue. |
| 8 | Debounce | Agenda events debounce for three seconds per meeting, bounded by ten seconds. Only the latest revision starts the council. |
| 9 | Fan-out | `step.sendEvent()` sends one event per dad. Their independent runs have separate retries; the parent joins saved submissions. |
| 10 | Priority | The VIP folding chair sets `priority.run` to 120; regular seats get zero. This affects queued work during contention. |
| 11 | Batching | Three submission activity events enter `batch-meeting-minutes`, grouped per meeting, max three or five seconds. One durable archive call commits the batch. |
| 12 | Agent Evals | `scoreMiddleware`, `group.experiment`, `step.score`, and `inngest.score.experiment` record eligibility and normalized audience reactions with explicit run/variant attribution. |

Implementation: [`src/functions.ts`](src/functions.ts). Event contracts: [`src/events.ts`](src/events.ts).

```mermaid
flowchart TD
  A[Agenda revisions] -->|debounce 3 seconds| B[Open meeting]
  B -->|fan-out| H[Hank]
  B -->|fan-out| D[Dale]
  B -->|fan-out| L[Bill]
  H --> J[Join three saved submissions]
  D --> J
  L --> J
  J --> E[Experiment: craft or heart]
  E -->|invoke| V[Bobby's verdict]
  V --> W[Wait for your Why]
  W --> S[Durable dramatic pause]
  S --> P[Reveal punchline]
  P --> R[Audience reaction scores variant]
  H & D & L --> Q[Batched clerk's minutes]
  C[Cancel matching meeting] -.-> B
  C -.-> S
```

## Next.js app

The frontend uses React and the Next.js App Router. `src/app/page.tsx` renders the council; interactive state and polling live in `src/components/`. HTTP actions are Next.js route handlers under `src/app/api/`, and `/api/inngest` uses `inngest/next`. The existing workflow and storage modules stay in `src/`.

## Run locally

Requires Node 24+ and pnpm 9.

```sh
pnpm install
pnpm dev
```

App: http://localhost:3210 · Inngest Dev Server: http://localhost:8288

`pnpm dev` reuses an existing Dev Server or starts its own, registering the council app. Use `PORT=3211 INNGEST_DEV_PORT=8295 pnpm dev` for isolated ports. Local state stays in ignored `.data/council.sqlite` across app restarts. New Dev Servers start with `--persist` and save local history under ignored `.data/inngest-PORT/`. A fresh local engine marks interrupted meetings as recoverable; **Resume saved meeting** starts a new workflow revision. This is different from resuming the exact paused execution in Cloud. An already running external Dev Server keeps its own settings.

No keys are needed locally. The Dev Server executes the experiment and score operations; use Inngest Cloud for the experiment comparison UI.

## Deployment

The app targets Vercel’s Next.js runtime, Inngest Cloud, and a **private Vercel Blob** store. SQLite is only used in memory to apply existing transactional rules to a meeting snapshot. Private Blob is the durable source of truth on Vercel; no production state depends on a local disk or warm function instance.

Each meeting is a separate private JSON snapshot. Conditional Blob writes use the previous ETag, retrying conflicts so simultaneous dad submissions cannot overwrite each other. Reads bypass the CDN and use identity encoding to preserve the strong ETag. The object store's token never reaches the browser.

Environment variables in the Vercel project:

```dotenv
INNGEST_EVENT_KEY=your-production-event-key
INNGEST_SIGNING_KEY=your-production-signing-key
BLOB_READ_WRITE_TOKEN=provided-by-the-connected-private-blob-store
```

Never set `INNGEST_DEV` in production. Deploy, then sync the production URL `https://council-of-suburban-dads.vercel.app/api/inngest` in Inngest Cloud. Vercel builds the app with `pnpm build` and serves its Next.js pages and API routes. To run a production build locally:

```sh
pnpm build
pnpm start
```

`pnpm start` serves http://localhost:3210 (override with `PORT`). Next.js loads `.env.local` automatically. For a local production build backed by the Dev Server, set `INNGEST_DEV=1` and keep that server running. When using Inngest Cloud, the serve endpoint must be publicly reachable.

Actions and outgoing events are committed together. HTTP handlers await event delivery before responding. Stable event IDs deduplicate retries. Reading a meeting retries any pending outbox items, so reopening a saved link recovers a previously unreachable event service. The demo does not run a background outbox daemon on serverless hosts.

Meeting URLs are unguessable UUID capability links: anyone you share a meeting link with can view and act on it. Topics and reactions are the only visitor content stored. This is a small public competition demo, not a multi-user account system. VIP is a free demonstration control, not a payment feature.

## Verification

### Blob read budget

Normal meeting GETs inspect the public state and pending outbox in one Blob snapshot read. Pending events still trigger delivery recovery; expiry discovered during a read is still persisted. Reads remain uncached so concurrent workflow writes are visible.

The browser polls active work every 1.5 seconds, waits ten seconds between checks while a human has not asked why, and checks pending scores or clerk receipts every five seconds. Hidden tabs pause polling and refresh when visible again. Cancelled, expired, and failed meetings stop after a bounded clerk window, even if their experiment remains `awaiting-reaction`. Revealed meetings also have a polling deadline if the score run stops.

Use local SQLite and the Inngest Dev Server for repeated smoke tests. Check `/api/health` for `storage: "sqlite"` and `cloud: false` first; a local server with a Blob token can use the remote store. `pnpm check` uses a mocked Blob backend to verify the one-read path without spending quota. Production smoke tests create real meetings and consume operations. Deleting old snapshots does not restore used operation quota.

```sh
pnpm check
pnpm smoke:frontend
pnpm smoke
# or test the deployed app:
COUNCIL_ORIGIN=https://council-of-suburban-dads.vercel.app pnpm smoke
COUNCIL_ORIGIN=https://council-of-suburban-dads.vercel.app pnpm smoke:frontend
```

`check` generates Next.js route types and runs TypeScript and state-boundary tests for punchline privacy, cancellation isolation, idempotency, first-reaction scoring, early cues, outbox persistence, agenda revisions, snapshot restoration, and duplicate audit batches.

`smoke:frontend` checks the server-rendered council controls, all twelve primitive descriptions, uncached HTML and API responses, conditional requests using the old bundled timestamp, the `/index.html` redirect, and the Next.js JavaScript/CSS assets. HTML and API responses use `no-store`; Next.js manages caching for its versioned static bundles.

`smoke` exercises real HTTP → Inngest → persisted state → HTTP flows: three independent submissions, either Bobby variant, durable cue and reveal, attributed score receipt, batching, cancellation isolation, debounced revisions, and fail-fast rejection. It creates demo meetings in the target environment. Queue load can increase its runtime.

## Submission

See [`SUBMISSION.md`](SUBMISSION.md) for the pitch, judge's walkthrough, and submission checklist. The deadline on the event page is December 23, 2026, at 11:59 p.m. Eastern.

## If a local meeting stays queued

The Dev Server must register the same app port you are visiting. `pnpm dev` now passes an explicit SDK base URL, so an isolated test server cannot overwrite another server's callback address. A saved queued or failed meeting has **Resume saved meeting**; this creates a new revision while ignoring delayed failures from older requests. Recovery never reopens a cancelled or delivered meeting.


Additional live regressions:

```sh
pnpm exec tsx scripts/queue-smoke.ts
pnpm exec tsx scripts/restart-smoke.ts
```

The queue check keeps one meeting waiting while a second from the same visitor is judged. The restart check uses isolated ports 3212 and 8297, restarts during a human wait, and verifies that Resume recovers the saved meeting and delivers its punchline. Those ports must be free.
