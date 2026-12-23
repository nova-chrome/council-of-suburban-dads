"use client";

import { useEffect, useState } from "react";
import AlleyScene from "./alley-scene";
import WorkflowProgress from "./workflow-progress";
import { workflowProof } from "../workflow";
import { terminal, useCouncil } from "./use-council";

const dads = [
  { id: "hank", name: "Hank" },
  { id: "dale", name: "Dale" },
  { id: "bill", name: "Bill" },
] as const;
const clock = new Intl.DateTimeFormat(undefined, {
  hour: "numeric", minute: "2-digit", second: "2-digit",
});
const numbers = new Intl.NumberFormat();
const statusText = {
  queued: "Getting the dads together",
  gathering: "The dads are writing their jokes",
  judging: "Bobby is choosing a winner",
  awaiting_cue: "Your turn to ask why",
  countdown: "Here comes the punchline",
  revealed: "The punchline is delivered",
  cancelled: "The joke was stopped",
  expired: "The meeting timed out",
  failed: "This meeting needs attention",
};

export default function Council() {
  const { session, busy, error, now, mutate, clearMeeting } = useCouncil();
  const [topic, setTopic] = useState("lawnmowers");
  const [vip, setVip] = useState(false);
  const [inspectionOpen, setInspectionOpen] = useState(false);
  useEffect(() => {
    if (session?.topic && ["lawnmowers", "grilling", "thermostats"].includes(session.topic)) {
      setTopic(session.topic);
    }
  }, [session?.id, session?.topic]);
  useEffect(() => {
    if (session) setVip(session.workflow.tier === "vip");
  }, [session?.id, session?.workflow.tier]);

  const w = session?.workflow;
  const active = Boolean(session && !terminal.has(session.status));
  const rejectedAgenda = Boolean(w?.rejectedAgenda);
  const pendingCue = Boolean(session?.status === "awaiting_cue" && session.cuedAt);
  const canRetry = (session?.status === "failed" && !rejectedAgenda) ||
    (session?.status === "queued" && now - session.updatedAt > 30000);
  const choosingTopic = !session || session.status === "queued";
  const winnerName = dads.find(dad => dad.id === session?.winner)?.name ?? "the winner";
  const countdown = session?.revealAt ? Math.max(0, Math.ceil((session.revealAt - now) / 1000)) : 3;
  const proof = workflowProof(session);
  const exercised = proof.filter(item => item.state === "Exercised").length;
  const submitted = session?.candidates.length ?? 0;
  const evaluationStatus = w?.evaluation?.status;
  const ratingNote = evaluationStatus === "scored"
    ? "Reaction recorded. Bobby will take it personally."
    : evaluationStatus === "unrated"
      ? "The two-minute rating window has closed. You can play another joke."
      : session?.rating
        ? "Reaction saved. Recording your score…"
        : "Your first reaction scores Bobby’s choice. You have two minutes.";

  const heading = !session ? "Pick a topic. Get a dad joke."
    : rejectedAgenda ? "That agenda was rejected"
    : session.status === "awaiting_cue" ? `${winnerName} has the winning joke`
    : session.status === "revealed" ? "Did Bobby pick a good joke?"
    : statusText[session.status];
  const instruction = !session ? "Hank, Dale, and Bill each submit a joke. Bobby picks one. You ask why for the punchline."
    : session.status === "queued" ? canRetry ? "This saved meeting hasn’t started. Resume it to try again." : "The agenda starts after three quiet seconds. You can still change the topic."
    : session.status === "gathering" ? `${submitted} of 3 submissions received. There’s nothing you need to do yet.`
    : session.status === "judging" ? "All three jokes are in. Bobby is comparing the submissions."
    : session.status === "awaiting_cue" ? pendingCue ? "Your cue is saved. The punchline is on its way." : "Read the setup in the scene, then ask why to hear the punchline."
    : session.status === "countdown" ? "A three-second dramatic pause. You can still stop the joke."
    : session.status === "revealed" ? "The punchline is in the scene. Give Bobby your verdict."
    : session.status === "cancelled" ? "The punchline stayed private. Start another joke whenever you’re ready."
    : session.status === "expired" ? "Nobody asked why within ten minutes. You can start another joke."
    : rejectedAgenda ? "This is the permanent-error demo. No dads were summoned and no jokes were submitted."
    : session.error ?? "Resume this saved meeting or start another joke.";

  function showPlayer() {
    document.getElementById("meeting-controls")?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  function action(name: string, data: Record<string, unknown> = {}) {
    if (session) void mutate(`/api/sessions/${session.id}/${name}`, data);
  }
  function startMeeting() {
    if (busy || active) return;
    showPlayer();
    void mutate("/api/sessions", { requestId: crypto.randomUUID(), topic, tier: vip ? "vip" : "regular" });
  }
  function anotherJoke() {
    clearMeeting();
    showPlayer();
  }

  return (
    <>
      <a className="skip-link" href="#main">Skip to the council</a>
      <div className="page-shell">
        <header className="site-header">
          <a className="wordmark" href="/" aria-label="Council of Suburban Dads home">
            <svg className="brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <path d="M5 31h30M8 31V16l6-5 6 5 6-5 6 5v15M8 23h24m-18-9v17m12-17v17" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Council of<br />Suburban Dads<span className="wordmark-period">.</span></span>
          </a>
          <span className="edition"><span>Made with Inngest</span>12 primitives. One dad joke.</span>
        </header>

        <main id="main">
          <section className="intro" aria-labelledby="page-title">
            <div>
              <h1 id="page-title">Big opinions. <span>Terrible punchlines.</span></h1>
              <p className="intro-explanation">Three dads compete to tell you a joke. Follow the meeting and the workflow that makes it happen.</p>
            </div>
          </section>

          <div className="council-layout">
            <section className="council-player" aria-labelledby="player-heading">
              <div className="player-command" id="meeting-controls">
                <div className="player-instruction" role="status" aria-live="polite">
                  <h2 id="player-heading">{heading}</h2>
                  <p id="next-step">{instruction}</p>
                </div>

                {choosingTopic && (
                  <form className="topic-form" id="topic-form" onSubmit={event => {
                    event.preventDefault();
                    if (session?.status === "queued") action("topic", { topic });
                    else startMeeting();
                  }}>
                    <div className="topic-start-row">
                      <div className="topic-field">
                        <label htmlFor="topic">Joke topic</label>
                        <select id="topic" name="topic" disabled={busy} value={topic} onChange={event => setTopic(event.target.value)}>
                          <option value="lawnmowers">Lawnmowers</option>
                          <option value="grilling">Grilling</option>
                          <option value="thermostats">Thermostats</option>
                        </select>
                      </div>
                      <button className="button button-primary" id={session ? "revise-button" : "start-button"} type="submit" disabled={busy}>
                        {busy ? "Saving…" : session ? "Update topic" : "Start a joke"}
                      </button>
                    </div>
                    <label className="priority-option">
                      <input type="checkbox" id="vip" disabled={busy || active} checked={vip} onChange={event => setVip(event.target.checked)} />
                      Use VIP queue priority <span>Free workflow demo</span>
                    </label>
                  </form>
                )}

                {session?.status === "awaiting_cue" && (
                  <button className="button button-primary" id="cue-button" type="button" disabled={busy || pendingCue} onClick={() => action("cue")}>
                    {pendingCue ? "Preparing the punchline…" : "Why? Hear the punchline"}
                  </button>
                )}
                {session?.status === "countdown" && (
                  <div className="countdown" id="countdown" role="timer" aria-label="Seconds until the punchline">{countdown || "…"}</div>
                )}
                {active && (
                  <div className="player-secondary-actions">
                    <button className="text-button" id="cancel-button" type="button" disabled={busy} onClick={() => action("cancel")}>
                      {session?.status === "awaiting_cue" || session?.status === "countdown" ? "Stop this joke" : "Stop the meeting"}
                    </button>
                    {canRetry && <button className="text-button" id="retry-button" type="button" disabled={busy} onClick={() => action("retry")}>Resume saved meeting</button>}
                  </div>
                )}

                {session?.status === "revealed" && (
                  <>
                    <fieldset className="reactions" id="reactions">
                      <legend className="sr-only">Rate Bobby’s choice</legend>
                      <div className="reaction-options">
                        {([[1, "Nothing"], [3, "Audible groan"], [5, "Actually funny"]] as const).map(([rating, label]) => (
                          <button className="button button-reaction" key={rating} type="button" aria-pressed={session.rating === rating}
                            disabled={busy || session.rating !== null || evaluationStatus === "unrated"} onClick={() => action("rating", { rating })}>
                            {label}
                          </button>
                        ))}
                      </div>
                      <p className="field-note" id="rating-note" role="status" aria-live="polite">{ratingNote}</p>
                    </fieldset>
                    <button className="text-button" id="another-joke-button" type="button" disabled={busy} onClick={anotherJoke}>Choose another joke →</button>
                  </>
                )}
                {session && !active && session.status !== "revealed" && (
                  <div className="end-actions">
                    {canRetry && <button className="button button-primary" id="retry-button" type="button" disabled={busy} onClick={() => action("retry")}>Resume saved meeting</button>}
                    <button className={`button ${canRetry ? "button-secondary" : "button-primary"}`} id="another-joke-button" type="button" disabled={busy} onClick={anotherJoke}>Choose another joke</button>
                  </div>
                )}
                <p className="error-message" id="error" role="alert" hidden={!error}>{error}</p>
              </div>

              <div className="theater" aria-label="The council in the alley">
                <AlleyScene session={session} topic={topic} vip={vip} countdown={countdown} />
              </div>
              <p className="scene-footnote">Scripted jokes. Real Inngest runs. Unnecessary paperwork.</p>
            </section>

            <aside className="workflow-sidebar" aria-labelledby="workflow-heading">
              <div className="workflow-sidebar-heading">
                <h2 id="workflow-heading">Live workflow</h2>
                <span>{session ? `${exercised} / 12 exercised` : "12 primitives wired up"}</span>
              </div>
              <WorkflowProgress session={session} />
              <dl className="workflow-receipts">
                <div><dt>Joke submissions</dt><dd>{submitted} / 3</dd></div>
                <div><dt>Archived records</dt><dd>{w?.archivedEvents ?? 0} / 3</dd></div>
                <div><dt>Audience score</dt><dd>{evaluationStatus === "scored" ? "Recorded" : session?.rating ? "Saving…" : "Pending"}</dd></div>
              </dl>
              <p className="field-note">Fail fast is available in the inspector. Queue controls are configured; verify their effects in Inngest under contention.</p>
              <a href="#workflow-proof" onClick={() => setInspectionOpen(true)}>Inspect all 12 primitives ↓</a>
              {session?.verdict && <a href="#scorecard" onClick={() => setInspectionOpen(true)}>See Bobby’s scores ↓</a>}
            </aside>
          </div>

          <details className="workflow-proof" id="workflow-proof" open={inspectionOpen} onToggle={event => setInspectionOpen(event.currentTarget.open)}>
            <summary>Workflow inspector <span id="proof-count">{session ? `${exercised} / 12 exercised in this meeting` : "Receipts, scores, and the judge’s guide"}</span></summary>
            <a className="inspector-back" href="#meeting-controls">Back to the joke ↑</a>
            <p className="field-note">Exercised means this meeting reached that behavior. Configured queue controls need overlapping runs and an Inngest trace to demonstrate their effects.</p>
            <div className="proof-grid" id="proof-grid">
              {proof.map(({ name, description, state }, index) => (
                <div key={name} className={`proof-item${state === "Exercised" ? " is-done" : ""}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <div><h3>{name}<span className="proof-state">{state}</span></h3><p>{description}</p></div>
                </div>
              ))}
            </div>

            {session?.verdict && w?.judging && (
              <section className="judge-scorecard" id="scorecard" aria-labelledby="scorecard-heading">
                <h2 id="scorecard-heading">Bobby’s scorecard · {w.judging.style} policy</h2>
                <p className="verdict">{session.verdict}</p>
                <p className="field-note">{w.judging.style === "craft" ? "Craft adds brevity, wordplay cues, and surprise." : "Heart favors personal stakes, with a smaller bonus for wordplay and surprise."} These are transparent text rules for scripted jokes. Ties follow council order: Hank, Dale, Bill.</p>
                <table>
                  <caption className="sr-only">Scores for all three submissions</caption>
                  <thead><tr><th scope="col">Dad</th><th scope="col">Brevity</th><th scope="col">Wordplay</th><th scope="col">Surprise</th><th scope="col">Heart</th><th scope="col">Total</th></tr></thead>
                  <tbody>{w.judging.scores.map(score => (
                    <tr key={score.dadId} data-winner={score.dadId === session.winner}>
                      <th scope="row">{dads.find(dad => dad.id === score.dadId)?.name}{score.dadId === session.winner ? " · winner" : ""}</th>
                      <td>{score.brevity}</td><td>{score.wordplay}</td><td>{score.surprise}</td><td>{score.heart}</td><td>{score.score}</td>
                    </tr>
                  ))}</tbody>
                </table>
                <p className="field-note">{w.judging.style === "heart" ? "Heart total = personal stakes + one quarter of each wordplay and surprise score, rounded down." : "Craft total = brevity + wordplay + surprise."}</p>
              </section>
            )}

            {session && (
              <section className="meeting-minutes" id="minutes-panel" aria-labelledby="minutes-heading">
                <h2 id="minutes-heading">Meeting minutes <span id="minutes-count">({numbers.format(session.minutes.length)})</span></h2>
                <ol id="minutes-list">{session.minutes.map(item => (
                  <li key={item.key}><time dateTime={new Date(item.createdAt).toISOString()}>{clock.format(item.createdAt)}</time><span>{item.text}</span></li>
                ))}</ol>
              </section>
            )}

            <section className="judge-guide" aria-labelledby="guide-heading">
              <h2 id="guide-heading">Judge’s walkthrough</h2>
              <ol className="judges-tour">
                <li><strong>Complete a joke.</strong> Choose a topic, start, ask why, and rate Bobby. Watch the live workflow and wait for the audience score to say Recorded.</li>
                <li><strong>Revise the agenda.</strong> During the three-second quiet period, change the topic and click Update topic. The debounce receipt shows the started revision.</li>
                <li><strong>Stop a punchline.</strong> Start another joke, ask why, and click Stop this joke during the pause. The punchline stays private, including after reloading its saved URL.</li>
                <li><strong>Inspect a queue.</strong> Start overlapping meetings in separate tabs, with VIP queue priority selected for one. Check queued runs in Inngest for concurrency, throttling, and ordering. Existing work is never preempted.</li>
                <li><strong>Reject an agenda.</strong> Use the button below after a meeting ends. Expect a permanent rejection, zero dad submissions, and Fail fast marked Exercised.</li>
              </ol>
              <div className="proof-actions">
                <button className="button button-secondary" id="invalid-button" type="button" disabled={busy || active} onClick={() => {
                  showPlayer();
                  void mutate("/api/sessions", { requestId: crypto.randomUUID(), scenario: "invalid-agenda" });
                }}>Test a forbidden agenda</button>
                <a href="https://github.com/nova-chrome/council-of-suburban-dads/blob/main/SUBMISSION.md" target="_blank" rel="noopener">Read the submission guide ↗</a>
              </div>
            </section>
          </details>
        </main>
        <footer className="site-footer">
          <p>Somewhere in Arlen, Texas. Probably still talking.</p>
          <p>An unofficial fan project for <a href="https://www.inngest.com/12-days-of-workflows">12 Days of Workflows ↗</a></p>
        </footer>
      </div>
    </>
  );
}
