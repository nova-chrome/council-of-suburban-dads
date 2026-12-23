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
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
});
const numbers = new Intl.NumberFormat();
const statusText = {
  queued: "The dads have been summoned",
  gathering: "Preparing three submissions",
  judging: "Bobby is deliberating",
  awaiting_cue: "The council has a winner",
  countdown: "Here comes the punchline",
  revealed: "Meeting accomplished",
  cancelled: "Meeting adjourned",
  expired: "The dads went home",
  failed: "The meeting hit a problem",
};

export default function Council() {
  const { session, busy, error, now, mutate } = useCouncil();
  const [topic, setTopic] = useState("lawnmowers");
  const [vip, setVip] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  useEffect(() => {
    if (
      session?.topic &&
      ["lawnmowers", "grilling", "thermostats"].includes(session.topic)
    )
      setTopic(session.topic);
  }, [session?.id, session?.topic]);
  useEffect(() => {
    if (session) setVip(session.workflow.tier === "vip");
  }, [session?.id, session?.workflow.tier]);
  const active = Boolean(session && !terminal.has(session.status));
  const rejectedAgenda = Boolean(session?.workflow.rejectedAgenda);
  const pendingCue = Boolean(
    session?.status === "awaiting_cue" && session.cuedAt,
  );
  const winnerName =
    dads.find((dad) => dad.id === session?.winner)?.name || "the winner";
  const canRetry =
    (session?.status === "failed" && !rejectedAgenda) ||
    (session?.status === "queued" && now - session.updatedAt > 30000);
  const countdown = session?.revealAt
    ? Math.max(0, Math.ceil((session.revealAt - now) / 1000))
    : 3;
  function showScene() {
    document.getElementById("meeting-controls")?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  function action(name: string, data: Record<string, unknown> = {}) {
    if (name === "cue") showScene();
    if (session) void mutate(`/api/sessions/${session.id}/${name}`, data);
  }
  const nextSteps = {
    queued: "The agenda is settling. You can revise it before the dads start.",
    gathering: `Collecting jokes: ${session?.candidates.length ?? 0} of 3 submitted.`,
    judging: "All three jokes are in. Bobby is choosing his favourite.",
    awaiting_cue: pendingCue
      ? "Your cue is saved. The punchline is on its way."
      : `Bobby picked ${winnerName}. It’s your turn: ask why to hear the punchline.`,
    countdown: "The winning dad is taking a three-second dramatic pause.",
    revealed:
      "The joke is delivered. Rate Bobby’s choice below, or convene another council.",
    cancelled: "Meeting adjourned. You can convene another council.",
    expired: "The cue window ended. Convene another council when you’re ready.",
    failed: rejectedAgenda
      ? "The forbidden agenda was rejected permanently. Pick a supported topic and convene another council."
      : "The workflow stopped. Resume the saved meeting or convene another council.",
  };
  const nextStep = session
    ? nextSteps[session.status]
    : "Pick a topic, then convene the council.";
  const verdict =
    session?.verdict ||
    (!session ? (
      <>
        Three grown men. One questionable decision. I'll handle it.
      </>
    ) : rejectedAgenda ? (
      "That agenda is outside our jurisdiction. A rare triumph for bureaucracy."
    ) : session.status === "failed" ? (
      "We’re going to need a new meeting."
    ) : session.status === "judging" ? (
      "Okay. Give me a second. There’s a lot to unpack here."
    ) : session.status === "cancelled" ? (
      "Meeting’s over. I’m going inside."
    ) : (
      "The dads are working on it. I’ve got very medium expectations."
    ));
  const judgeNote = !session
    ? "Bobby will choose a winner once all three dads submit."
    : session.verdict
      ? session.status === "cancelled"
        ? "The verdict stands. The punchline stays classified."
        : "A unanimous decision. Bobby was the only voter."
      : "Bobby judges the submissions. Your reaction scores his choice.";
  const delivery = {
    label: "The council is at work",
    heading: "Good things take a few dad seconds.",
    note:
      session?.status === "judging"
        ? "All three submissions are in. Bobby is choosing a winner."
        : "Hank, Dale, and Bill are each preparing a joke.",
  };
  if (
    session &&
    ["awaiting_cue", "countdown", "revealed"].includes(session.status)
  ) {
    delivery.label = `${winnerName} has the floor`;
    delivery.heading = session.setup ?? "";
    delivery.note =
      session.status === "awaiting_cue"
        ? "You know your part. Ask why, or spare yourself."
        : session.status === "countdown"
          ? "A three-second pause. The winner insists it helps."
          : `${winnerName} would like to thank the council for this opportunity.`;
  } else if (session?.status === "cancelled") {
    Object.assign(delivery, {
      label: "Meeting adjourned",
      heading: "A rare victory for good judgment.",
      note: "You stopped the joke. Its punchline was never released.",
    });
  } else if (session?.status === "expired") {
    Object.assign(delivery, {
      label: "Meeting expired",
      heading: "Nobody asked why. The dads went home.",
      note: "Convene another council when you’re ready for the punchline.",
    });
  } else if (session?.status === "failed") {
    Object.assign(delivery, {
      label: rejectedAgenda ? "Permanent rejection" : "Meeting interrupted",
      heading: rejectedAgenda ? "Agenda rejected. No appeals." : "The council couldn’t finish this one.",
      note: rejectedAgenda ? "The forbidden topic was rejected without retrying. No dads were summoned and no jokes were submitted." : session.error ?? "",
    });
  } else if (session?.status === "queued") {
    delivery.note = canRetry
      ? "This meeting has not started. Use “Resume saved meeting” above to retry it."
      : "Your meeting is saved. The agenda settles for three seconds, then the dads begin.";
  }
  const ratingNote =
    session?.workflow.evaluation?.status === "scored"
      ? "Reaction recorded. Bobby will take it personally."
      : session?.workflow.evaluation?.status === "unrated"
        ? "The two-minute scoring window closed. You can still hear the joke."
        : session?.rating
          ? "Reaction saved. Recording your score…"
          : "Did his choice land? Rate the joke within two minutes.";
  const w = session?.workflow;
  const proof = workflowProof(session);

  const act = !session
    ? "The cold open"
    : session.status === "queued"
      ? "01 / Set the agenda"
      : ["gathering", "judging"].includes(session.status)
        ? "02 / Council business"
        : session.status === "awaiting_cue"
          ? "03 / Your line"
          : session.status === "countdown"
            ? "04 / Comic timing"
            : session.status === "revealed"
              ? "05 / Hold for groans"
              : "End scene";

  function startMeeting() {
    if (busy || active) return;
    showScene();
    void mutate("/api/sessions", {
      requestId: crypto.randomUUID(),
      topic,
      tier: vip ? "vip" : "regular",
    });
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to the council
      </a>
      <div className="page-shell">
        <header className="site-header">
          <a className="wordmark" href="/" aria-label="The alley council home">
            <svg
              className="brand-mark"
              viewBox="0 0 40 40"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M5 31h30M8 31V16l6-5 6 5 6-5 6 5v15M8 23h24m-18-9v17m12-17v17"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>
              Council of
              <br />
              Suburban Dads<span className="wordmark-period">.</span>
            </span>
          </a>
          <span className="header-note">
            A very local government.
            <br />A very questionable purpose.
          </span>
          <span className="edition">
            <span>Made with Inngest</span>12 primitives. One dad joke.
          </span>
        </header>
        <main id="main">
          <section className="intro" aria-labelledby="page-title">
            <div className="intro-copy">
              <span className="eyebrow">A playable backyard sitcom</span>
              <h1 id="page-title">
                Big opinions. <span>Terrible punchlines.</span>
              </h1>
            </div>
            <p className="intro-note">
              Three dads. One unqualified judge.
              <br />
              And you, enabling the whole thing.
            </p>
          </section>
          <div className="quick-start" id="meeting-controls" aria-label="Start a council meeting">
            <div className="quick-start-controls">
              <label className="sr-only" htmlFor="quick-topic">Meeting topic</label>
              <select id="quick-topic" value={topic} disabled={busy || (active && session?.status !== "queued")} onChange={event => setTopic(event.target.value)}>
                <option value="lawnmowers">Lawnmowers</option>
                <option value="grilling">Grilling</option>
                <option value="thermostats">Thermostats</option>
              </select>
              {session?.status === "queued" ? (
                <button className="button button-primary" type="button" id="quick-revise-button" disabled={busy} onClick={() => action("topic", { topic })}>
                  Revise the agenda
                </button>
              ) : session?.status === "awaiting_cue" ? (
                <button className="button button-primary" type="button" id="quick-cue-button" disabled={busy || pendingCue} onClick={() => action("cue")}>
                  {pendingCue ? "Preparing the punchline…" : `Ask ${winnerName} why`}
                </button>
              ) : (
                <button className="button button-primary" type="submit" form="topic-form" id="quick-start-button" disabled={busy || active}>
                  {busy ? "Saving the meeting…" : active ? "Council in session" : session ? "Convene another council" : "Convene the council"}
                </button>
              )}
            </div>
            <a href="#workflow-proof" onClick={() => setTourOpen(true)}>Judge’s tour ↓</a>
          </div>
          <WorkflowProgress session={session} />
          <section className="theater" aria-labelledby="council-heading">
            <div className="theater-topline">
              <h2 id="council-heading">{act}</h2>
              <span className="meeting-state" id="meeting-state">
                {session
                  ? rejectedAgenda ? "Agenda rejected as intended" : statusText[session.status]
                  : "Nothing on the agenda. As usual."}
              </span>
            </div>
            <AlleyScene
              session={session}
              topic={topic}
              setTopic={setTopic}
              vip={vip}
              setVip={setVip}
              countdown={countdown}
              chairLocked={busy || active}
              locked={busy || (active && session?.status !== "queued")}
            />
            <div className="scene-toolbar">
              <span className="scene-direction">
                {session?.status === "awaiting_cue"
                  ? "That’s your cue →"
                  : session?.status === "countdown"
                    ? "The pause is part of the joke"
                    : session?.status === "revealed"
                      ? "A very patient audience"
                      : active
                        ? "Council in session"
                        : "Your next move"}
              </span>
              <div className="scene-toolbar-actions">
                <button
                  className="scene-action scene-action-cue"
                  id="top-cue-button"
                  type="button"
                  hidden={session?.status !== "awaiting_cue"}
                  disabled={busy || pendingCue}
                  onClick={() => action("cue")}
                >
                  {pendingCue
                    ? "Preparing the punchline…"
                    : `Ask ${winnerName} why`}
                </button>
                <button
                  className="scene-action"
                  type="button"
                  hidden={!active}
                  disabled={busy}
                  onClick={() => action("cancel")}
                >
                  {session?.status === "countdown" ||
                  session?.status === "awaiting_cue"
                    ? "Please don’t"
                    : "Adjourn"}
                </button>
                <a
                  className="scene-action scene-action-cue"
                  href="#reactions"
                  hidden={session?.status !== "revealed"}
                >
                  Rate the damage ↓
                </a>
                <a className="scene-action" href="#controls" hidden={active}>
                  {session?.status === "revealed"
                    ? "Another episode ↓"
                    : session
                      ? "Call another meeting ↓"
                      : "Set the agenda ↓"}
                </a>
              </div>
            </div>
            <div className="theater-bottomline">
              <span>Est. sometime after the game</span>
              <span>No laugh track. You’re on your own.</span>
            </div>
          </section>
          <p className="error-message" id="error" role="alert" hidden={!error}>
            {error}
          </p>
          <div className="episode-controls" id="controls">
            <div className="agenda">
              <span className="eyebrow">01 / Call the meeting</span>
              <form
                className="topic-form"
                id="topic-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  startMeeting();
                }}
              >
                <label htmlFor="topic">What’s on the agenda?</label>
                <div className="topic-control">
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M4 16h15l-2-6H7l-3 6Zm3-6L5 5H2m7 3h6m-8 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <select
                    id="topic"
                    name="topic"
                    disabled={busy || (active && session?.status !== "queued")}
                    value={topic}
                    onChange={(event) => setTopic(event.target.value)}
                    aria-describedby="demo-note"
                  >
                    <option value="lawnmowers">Lawnmowers</option>
                    <option value="grilling">Grilling</option>
                    <option value="thermostats">Thermostats</option>
                  </select>
                </div>
                <label className="priority-option">
                  <input
                    type="checkbox"
                    id="vip"
                    disabled={busy || active}
                    checked={vip}
                    onChange={(event) => setVip(event.target.checked)}
                  />{" "}
                  Bring the good folding chair <span>VIP priority</span>
                </label>
                <button
                  className="button button-primary"
                  id="start-button"
                  type="submit"
                  disabled={busy || active}
                >
                  {busy && !session
                    ? "Summoning the dads…"
                    : active
                      ? "Council in session"
                      : session
                        ? "Convene another council"
                        : "Convene the council"}
                </button>

                <p
                  className="field-note"
                  id="next-step"
                  role="status"
                  aria-live="polite"
                >
                  {nextStep}
                </p>
                <button
                  className="button button-secondary"
                  id="revise-button"
                  type="button"
                  hidden={session?.status !== "queued"}
                  disabled={busy}
                  onClick={() => action("topic", { topic })}
                >
                  Revise the agenda
                </button>
                <button
                  className="button button-secondary"
                  id="retry-button"
                  type="button"
                  hidden={!canRetry}
                  disabled={busy}
                  onClick={() => action("retry")}
                >
                  Resume saved meeting
                </button>
                <p className="field-note" id="demo-note">
                  Scripted jokes. Real workflows. Unnecessary paperwork.
                </p>
              </form>
            </div>
            <div className="episode-story">
              <section
                className="delivery"
                id="delivery"
                aria-labelledby="delivery-heading"
              >
                <div className="delivery-content">
                  <span className="role-label" id="delivery-label">
                    {session
                      ? delivery.label
                      : "How this meeting works"}
                  </span>
                  <h2 id="delivery-heading">
                    {session
                      ? delivery.heading
                      : "Pull up a chair. Lower your expectations."}
                  </h2>
                  <p
                    className="punchline"
                    id="punchline"
                    hidden={session?.status !== "revealed"}
                  >
                    {session?.punchline}
                  </p>
                  <p className="delivery-note" id="delivery-note">
                    {session
                      ? delivery.note
                      : "Pick a topic and convene the council. Three dads submit a joke, Bobby picks his favorite, and you ask why. You can still stop the punchline."}
                  </p>
                  <p
                    id="announcement"
                    className="sr-only"
                    role="status"
                    aria-live="polite"
                  >
                    {session?.status === "revealed"
                      ? `${winnerName}: ${session.punchline}`
                      : session
                        ? statusText[session.status]
                        : ""}
                  </p>
                </div>
                <div
                  className="delivery-actions"
                  id="delivery-actions"
                  hidden={!active}
                >
                  <button
                    className="button button-primary"
                    id="cue-button"
                    type="button"
                    hidden={session?.status !== "awaiting_cue"}
                    disabled={busy || pendingCue}
                    onClick={() => action("cue")}
                  >
                    {pendingCue
                      ? `Giving ${winnerName} the floor…`
                      : `I don't know, ${winnerName}. Why?`}
                  </button>
                  <button
                    className="button button-secondary"
                    id="cancel-button"
                    type="button"
                    disabled={busy}
                    onClick={() => action("cancel")}
                  >
                    {session &&
                    ["queued", "gathering", "judging"].includes(session.status)
                      ? "Adjourn the meeting"
                      : "Please don't"}
                  </button>
                  <div
                    className="countdown"
                    id="countdown"
                    role="timer"
                    aria-label="Seconds until the punchline"
                    hidden={session?.status !== "countdown"}
                  >
                    {countdown || "…"}
                  </div>
                </div>
                <fieldset
                  className="reactions"
                  id="reactions"
                  hidden={session?.status !== "revealed"}
                >
                  <legend>Did Bobby pick the right joke?</legend>
                  <div className="reaction-options">
                    <button
                      className="button button-reaction"
                      type="button"
                      data-rating="1"
                      aria-pressed={session?.rating === 1}
                      disabled={busy || session?.rating !== null}
                      onClick={() => action("rating", { rating: 1 })}
                    >
                      Nothing
                    </button>
                    <button
                      className="button button-reaction"
                      type="button"
                      data-rating="3"
                      aria-pressed={session?.rating === 3}
                      disabled={busy || session?.rating !== null}
                      onClick={() => action("rating", { rating: 3 })}
                    >
                      Audible groan
                    </button>
                    <button
                      className="button button-reaction"
                      type="button"
                      data-rating="5"
                      aria-pressed={session?.rating === 5}
                      disabled={busy || session?.rating !== null}
                      onClick={() => action("rating", { rating: 5 })}
                    >
                      I'm telling someone
                    </button>
                  </div>
                  <p className="field-note" id="rating-note">
                    {ratingNote}
                  </p>
                </fieldset>
              </section>

              <aside className="bobby-verdict" aria-labelledby="verdict-title">
                <span className="verdict-badge" aria-hidden="true">
                  B.
                </span>
                <div>
                  <h3 id="verdict-title">Bobby’s ruling</h3>
                  <p id="verdict" className="verdict">
                    {verdict}
                  </p>
                  <p className="judge-note" id="judge-note">
                    {judgeNote}
                  </p>
                  {w?.judging && session?.verdict && (
                    <details className="judge-scorecard">
                      <summary>Bobby’s scorecard · {w.judging.style} policy</summary>
                      <p className="field-note">
                        {w.judging.style === "craft"
                          ? "Craft adds brevity, wordplay cues, and surprise."
                          : "Heart favors personal stakes, with a smaller bonus for wordplay and surprise."}
                        {" "}These are transparent text rules for scripted jokes. Ties follow council order: Hank, Dale, Bill.
                      </p>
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
                      <p className="field-note">{w.judging.style === "heart" ? "Heart total = personal stakes + one quarter of each wordplay and surprise score, rounded down." : "Craft total = brevity + wordplay + surprise. Heart points do not contribute to this policy."}</p>
                    </details>
                  )}
                </div>
              </aside>
            </div>
          </div>
          <details
            className="meeting-minutes"
            id="minutes-panel"
            hidden={!session}
          >
            <summary>
              Read the meeting minutes{" "}
              <span id="minutes-count">
                {session ? `(${numbers.format(session.minutes.length)})` : ""}
              </span>
            </summary>
            <ol id="minutes-list">
              {session?.minutes.map((item) => (
                <li key={item.key}>
                  <time dateTime={new Date(item.createdAt).toISOString()}>
                    {clock.format(item.createdAt)}
                  </time>
                  <span>{item.text}</span>
                </li>
              ))}
            </ol>
          </details>
          <details className="workflow-proof" id="workflow-proof" open={tourOpen} onToggle={event => setTourOpen(event.currentTarget.open)}>
            <summary>
              How one joke uses all twelve primitives{" "}
              <span id="proof-count">
                {session
                  ? `${proof.filter(item => item.state === "Exercised").length} / 12 exercised in this meeting`
                  : "The council’s unnecessary machinery"}
              </span>
            </summary>
            <p className="field-note">The live receipt distinguishes exercised behavior from configured controls. Queue ordering needs overlapping runs and an Inngest trace; an ordinary meeting does not demonstrate it.</p>
            <ol className="judges-tour">
              <li><strong>Hear one joke.</strong> Convene, watch the five stages above, ask why, and rate Bobby. Agent Evals is exercised when the score receipt says scored.</li>
              <li><strong>Change your mind.</strong> During the three-second agenda window, use the top topic picker and click Revise the agenda. The started revision proves which agenda won.</li>
              <li><strong>Stop the punchline.</strong> In another meeting, ask why and click Please don’t during the countdown. The cancelled meeting keeps every punchline private.</li>
              <li><strong>Make a queue.</strong> Open several meetings in separate tabs, bring the good folding chair in one, and convene them close together. Check Inngest’s queued runs for concurrency, throttling, and VIP ordering. Existing work is never preempted.</li>
              <li><strong>Reject an agenda.</strong> Use the forbidden-agenda button below after the current meeting ends. The permanent-error receipt should show zero dad submissions.</li>
            </ol>
            <div className="proof-grid" id="proof-grid">
              {proof.map(({name, description, state}, index) => (
                <div
                  key={name}
                  className={`proof-item${state === "Exercised" ? " is-done" : ""}`}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{name} <span className="proof-state">{state}</span></h3>
                    <p>{description}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="proof-actions">
              <button
                type="button"
                className="button button-secondary"
                id="invalid-button"
                disabled={busy || active}
                onClick={() =>
                  void mutate("/api/sessions", {
                    requestId: crypto.randomUUID(),
                    scenario: "invalid-agenda",
                  })
                }
              >
                Try a forbidden agenda
              </button>
              <a
                href="https://github.com/nova-chrome/council-of-suburban-dads/blob/main/SUBMISSION.md"
                target="_blank"
                rel="noopener"
              >
                Read the judge’s guide ↗
              </a>
            </div>
            <p className="field-note">
              The forbidden agenda intentionally fails once with
              NonRetriableError. Bobby's “craft” and “heart” policies are
              deterministic text-scoring rules; your reaction is recorded as a real Agent
              Eval in Inngest Cloud.
            </p>
          </details>
        </main>
        <footer className="site-footer">
          <p>
            Somewhere in Arlen, Texas. <span>Probably still talking.</span>
          </p>
          <p>
            An unofficial fan project for{" "}
            <a href="https://www.inngest.com/12-days-of-workflows">
              12 Days of Workflows ↗
            </a>
          </p>
        </footer>
      </div>
    </>
  );
}
