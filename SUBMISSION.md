# Council of Suburban Dads — build-a-thon entry

**Deployed URL:** https://council-of-suburban-dads.vercel.app

**Public GitHub repository:** https://github.com/nova-chrome/council-of-suburban-dads

## Pitch your workflow

A dad joke should take five seconds. The Council of Suburban Dads gives it an event-driven municipal government.

Hank, Dale, and Bill receive the agenda in three independent workflows. They queue politely, respect the joke-writing throttle, and submit to Bobby, an unqualified final authority whose judging policy is itself an A/B experiment. Craft scores brevity, wordplay, and surprise; heart favors personal stakes. Every submission gets a score, and all three dads can win. You must personally ask the winner “Why?” before a durable dramatic pause releases one punchline. Change your mind and the council adjourns without leaking it. The clerk batches the paperwork. Your groan becomes an evaluation score.

All twelve primitives earn their keep: durable steps, permanent errors, invoke, event waits, sleep and cancellation, keyed concurrency, throttling, debounce, fan-out, priority, batching, and Agent Evals. Revise an agenda before the quiet period ends; bring a VIP folding chair to jump the queue; try a forbidden agenda to fail fast. A prominent five-stage workflow rail follows the meeting, Bobby publishes a scorecard, and the live workflow receipt separates exercised behavior from configured queue controls.

The joke library is scripted; Bobby’s two judging policies are inspectable lexical scoring rules applied to the submitted text. They are not LLM judges. The Inngest executions, experiment attribution, audience scores, and durable private storage are real. No account is needed to try it.

## Judge's walkthrough

1. **First joke, about 30 seconds.** Use the topic picker and **Start a joke** in the player. Watch agenda → three submissions → Bobby’s ruling → your cue → punchline and score. Ask the winner **Why?**, hear the joke, and rate it. Wait for **Reaction recorded**; the Agent Evals receipt now reads **Exercised**.
2. **Inspect the judging.** Click **See Bobby’s scores** in the live workflow rail to open the inspector. Both policies rank the submitted text with deterministic rules, and the table shows all three totals. Craft selects Dale on grilling; heart favors Bill’s personal stakes. A different topic can change the craft winner. The experiment selects the policy; audience reactions score it. No punchline appears in the pre-reveal scorecard.
3. **Revise and cancel.** Convene another meeting. During its three-second agenda window, use the same topic picker and **Update topic**. The receipt shows the started revision. After Bobby rules, ask why, then click **Stop this joke** during the three-second pause. The meeting ends with no public punchline. Reopen its saved URL to confirm.
4. **Inspect queue controls.** Follow the **Live workflow** beside the player; expand **Workflow inspector** for the walkthrough and receipts. Start overlapping meetings in multiple tabs; enable **Use VIP queue priority** for one. In Inngest, inspect the dad runs: one executing writing step per visitor, at most three starts per six seconds, and a +120-second priority expression for VIP runs. Priority affects queued work and never preempts an executing run. The UI labels these controls **Configured**, since a normal meeting alone cannot prove contention or ordering.
5. **Reject an agenda.** After a meeting ends, open the workflow inspector and click **Test a forbidden agenda**. Wait for failure: there should be zero submissions and **Fail fast · Exercised**. A failed meeting from another cause does not earn that receipt.

Every public meeting has a saved URL for reload recovery. Full mappings and implementation links are in the README.

## Form details

Submit at https://www.inngest.com/12-days-of-workflows by December 23, 2026, at 11:59 p.m. Eastern. Enter your name, email, optional company and LinkedIn profile, the two URLs above, and the pitch. Check the box confirming all twelve primitives. The build-a-thon entry is separate from the daily raffle.

## Final release checks

Run against the deployed app after releasing the code:

```sh
pnpm check
pnpm build
COUNCIL_ORIGIN=https://council-of-suburban-dads.vercel.app pnpm smoke:frontend
COUNCIL_ORIGIN=https://council-of-suburban-dads.vercel.app pnpm smoke
```

The live smoke creates disposable demo meetings and exercises reveal, score acknowledgment, cancellation isolation, revised agendas, batching, and permanent rejection. For queue isolation, run `COUNCIL_ORIGIN=https://council-of-suburban-dads.vercel.app pnpm exec tsx scripts/queue-smoke.ts`.

For a short recording, show the single player flow and its live workflow rail, open Bobby’s scorecard, then show one cancelled punchline and the workflow receipt. Use the pitch above with the deployed app and public repository URLs in the submission form.
