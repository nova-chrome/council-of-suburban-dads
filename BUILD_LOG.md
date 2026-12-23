# Build log

## Phase 1: A complete lawnmower meeting

- Started the entry in its own project so the course exercises stay useful as references.
- Gave Hank, Dale, and Bill separate invoked workflows; even the fixed-joke version has actual independent runs to inspect.
- Made Bobby's first verdict deterministic: Bill wins, every time. This keeps the first flow easy to debug before adding a model.
- Kept every punchline out of public responses until delivery. The browser countdown is just a display of the server's timestamp.
- Saved clicks and outgoing events together so a brief Dev Server outage doesn't lose the visitor's action.
- Closed the early-click gap with persisted cue checks between event waits, and guarded delivery so cancellation wins even if its event arrives late.
- Added isolated state tests and a smoke check against the actual local Inngest server.
- Image generation rejected the proposed character lineup. The first UI uses typographic character nameplates instead of leaving a broken asset.
- Browser testing caught a missing ID on the delivery controls; fixed it, then completed cue, reveal, reaction persistence, and cancellation through the UI. Desktop and phone layouts were inspected, and the design checker reported no findings.

## Phase 2: A submission with all twelve primitives

- Kept the original council and its visual design, adding three selectable topics and a free VIP folding chair.
- Gave agenda revisions a real debounce, visitors separate concurrency lanes, VIP meetings a priority expression, and dad submissions a shared throttle.
- Made the three dad runs an explicit event fan-out, while Bobby remains an invoked child with his own retries.
- Added a batched council clerk so the three submissions generate one archive operation instead of three separate writes.
- Compared Bobby's craft and heart policies in an Inngest experiment. The first audience reaction becomes a variant-attributed score, with a visible acknowledgement receipt.
- Kept jokes and policies scripted and labelled them clearly; the orchestration and evaluation infrastructure are real.
- Preserved the transactional SQLite rules locally and reused them in isolated in-memory snapshots backed by private Blob in production. Conditional writes protect simultaneous dad submissions.
- Found that compressed Blob reads return weak ETags. Identity encoding preserves the strong ETag needed for conditional updates; a real parallel cloud-storage check now passes.
- Added a forbidden-agenda demonstration, a twelve-primitives receipt, state tests, an expanded live smoke check, and the submission pitch.

## Phase 3: Recovering a local meeting

- Found a local Dev Server registration still pointing to a stopped test app. Restored the live local callback and recovered the visitor's saved meeting.
- Pinned the SDK base URL explicitly and checked two simultaneous local app/server pairs: each server kept its own callback address.
- Added saved-meeting recovery and revision-aware failure handling, so delayed failures from old requests cannot interrupt a retry.
- Added regression checks for recovery, obsolete failure callbacks, and protection of already ended meetings; ten state tests now pass.

## Phase 4: Meetings should not block other meetings

- Reproduced the visitor's stalled queue using the same browser cookie; previous smoke tests used a different visitor for every meeting and missed it.
- Moved keyed concurrency onto the short joke-writing jobs, leaving human waits out of that visitor lane. A second meeting now reaches its verdict while the first still waits for Why.
- Made overdue cue windows expire in saved state even when the local workflow server has lost the corresponding execution, and extended new cue windows to ten minutes.
- Tested an actual local engine restart. Persisted history did not resume the paused execution, so a fresh engine now marks interrupted meetings recoverable and Resume creates a new workflow revision.
- Moved the Why action near the top and added a plain-language next step; restored polling when returning through the browser's back cache.
- Verified twelve state tests, same-visitor queue isolation, restart recovery, browser return navigation, punchline delivery, and a scored reaction. Jokes remain explicitly scripted.
