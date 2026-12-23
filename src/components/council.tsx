"use client";

import { useEffect, useState } from "react";
import AlleyScene from "./alley-scene";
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
  const pendingCue = Boolean(
    session?.status === "awaiting_cue" && session.cuedAt,
  );
  const winnerName =
    dads.find((dad) => dad.id === session?.winner)?.name || "the winner";
  const canRetry =
    session?.status === "failed" ||
    (session?.status === "queued" && now - session.updatedAt > 30000);
  const countdown = session?.revealAt
    ? Math.max(0, Math.ceil((session.revealAt - now) / 1000))
    : 3;
  function showScene() {
    document.getElementById("council-heading")?.scrollIntoView({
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
    failed:
      "The workflow stopped. Resume the saved meeting or convene another council.",
  };
  const nextStep = session
    ? nextSteps[session.status]
    : "Pick a topic, then convene the council.";
  const verdict =
    session?.verdict ||
    (!session ? (
      <>
        Three grown men.
        <br />
        One questionable decision.
        <br />
        I'll handle it.
      </>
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
      : "Bobby compares two scripted judging policies. Your reaction scores his choice.";
  const delivery = {
    label: "The council is at work",
    heading: "Good things take a few dad seconds.",
    note:
      session?.status === "judging"
        ? "All three submissions are in. Bobby is choosing a winner."
        : "Three separate dad workflows are preparing their jokes.",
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
          ? "A three-second durable pause. The winner insists it helps."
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
      label: "Meeting interrupted",
      heading: "The council couldn’t finish this one.",
      note: session.error ?? "",
    });
  } else if (session?.status === "queued") {
    delivery.note = canRetry
      ? "This meeting has not started. Use “Resume saved meeting” above to retry it."
      : "Your meeting is saved. The agenda settles for three seconds, then the dads begin.";
  }
  const ratingNote =
    session?.workflow.evaluation?.status === "scored"
      ? "Agent Eval recorded in Inngest. Bobby will take it personally."
      : session?.workflow.evaluation?.status === "unrated"
        ? "The two-minute scoring window closed. You can still hear the joke."
        : session?.rating
          ? "Reaction saved. Recording the Agent Eval…"
          : "Your first reaction scores Bobby’s judging policy. Rate within two minutes.";
  const w = session?.workflow;
  const started = Boolean(w?.runControls);
  const submitted = session?.candidates.length ?? 0;
  const proof: [string, string, boolean][] = [
    ["Durable steps", "Saved work survives retries.", started],
    [
      "Fail fast",
      "Invalid agendas stop without retries.",
      started || session?.status === "failed",
    ],
    [
      "Invoke",
      "Bobby judges in an independent child run.",
      Boolean(session?.verdict),
    ],
    [
      "Wait for event",
      "The winner waits for your “Why?”",
      Boolean(session?.cuedAt),
    ],
    [
      "Sleep + cancel",
      "A cancellable, durable dramatic pause.",
      Boolean(
        session &&
          ["countdown", "revealed", "cancelled"].includes(session.status),
      ),
    ],
    [
      "Concurrency keys",
      "Joke-writing steps have a visitor lane. Waiting for Why never reserves that lane.",
      submitted > 0,
    ],
    [
      "Throttling",
      "At most three dad runs start per six seconds.",
      submitted > 0,
    ],
    [
      "Debounce",
      `Three quiet seconds; latest agenda wins. Revision ${w?.startedRevision || w?.revision || 1}.`,
      started,
    ],
    ["Fan-out", "Three events, three independent dad runs.", submitted === 3],
    [
      "Priority",
      `${w?.tier === "vip" ? "VIP chair: +120 seconds" : "Regular chair"} in the work queue.`,
      started,
    ],
    [
      "Batching",
      `${w?.archivedEvents || 0} submission records archived in batches of up to three.`,
      (w?.archivedEvents ?? 0) >= 3,
    ],
    [
      "Agent Evals",
      w?.evaluation
        ? `${w.evaluation.variant} policy · ${w.evaluation.status}`
        : "Two judging policies; your reaction scores the chosen variant.",
      Boolean(w?.evaluation),
    ],
  ];

  const act = !session
    ? "THE COLD OPEN"
    : session.status === "queued"
      ? "01 / SET THE AGENDA"
      : ["gathering", "judging"].includes(session.status)
        ? "02 / COUNCIL BUSINESS"
        : session.status === "awaiting_cue"
          ? "03 / YOUR LINE"
          : session.status === "countdown"
            ? "04 / COMIC TIMING"
            : session.status === "revealed"
              ? "05 / HOLD FOR GROANS"
              : "END SCENE";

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
            <span>POWERED BY INNGEST</span>12 primitives. One dad joke.
          </span>
        </header>
        <main id="main">
          <section className="intro" aria-labelledby="page-title">
            <div className="intro-copy">
              <span className="eyebrow">A PLAYABLE BACKYARD SITCOM</span>
              <h1 id="page-title">
                Big opinions. <em>Terrible punchlines.</em>
              </h1>
            </div>
            <p className="intro-note">
              Three dads. One unqualified judge.
              <br />
              And you, enabling the whole thing.
            </p>
          </section>
          <section className="theater" aria-labelledby="council-heading">
            <div className="theater-topline">
              <h2 id="council-heading">{act}</h2>
              <span className="meeting-state" id="meeting-state">
                {session
                  ? statusText[session.status]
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
                  ? "THAT’S YOUR CUE →"
                  : session?.status === "countdown"
                    ? "THE PAUSE IS PART OF THE JOKE."
                    : session?.status === "revealed"
                      ? "YOU’VE BEEN A VERY PATIENT AUDIENCE."
                      : active
                        ? "COUNCIL BUSINESS. PLEASE STAND BY."
                        : "YOUR NEXT MOVE"}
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
              <span>EST. SOMETIME AFTER THE GAME</span>
              <span>NO LAUGH TRACK. YOU’RE ON YOUR OWN.</span>
            </div>
          </section>
          <p className="error-message" id="error" role="alert" hidden={!error}>
            {error}
          </p>
          <div className="episode-controls" id="controls">
            <div className="agenda">
              <span className="eyebrow">01 / CALL THE MEETING</span>
              <form
                className="topic-form"
                id="topic-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!active) {
                    showScene();
                    void mutate("/api/sessions", {
                      requestId: crypto.randomUUID(),
                      topic,
                      tier: vip ? "vip" : "regular",
                    });
                  }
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
                      : "Your part in this very important meeting"}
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
                      : "Pick an object in the alley to set the agenda, then convene the council. Bobby will decide whose joke you get to hear."}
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
                  <h3 id="verdict-title">BOBBY’S RULING</h3>
                  <p id="verdict" className="verdict">
                    {verdict}
                  </p>
                  <p className="judge-note" id="judge-note">
                    {judgeNote}
                  </p>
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
          <details className="workflow-proof" id="workflow-proof">
            <summary>
              How one joke uses all twelve primitives{" "}
              <span id="proof-count">
                {session
                  ? `${proof.filter((item) => item[2]).length} / 12 observed in this meeting`
                  : "The council’s unnecessary machinery"}
              </span>
            </summary>
            <p className="field-note">
              Real Inngest runs, not browser timers. Open several tabs to create
              queue contention; bring a VIP chair to move ahead of regular
              meetings. Priority applies while work is queued.
            </p>
            <div className="proof-grid" id="proof-grid">
              {proof.map(([name, description, done], index) => (
                <div
                  key={name}
                  className={`proof-item${done ? " is-done" : ""}`}
                >
                  <span>{done ? "✓" : String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{name}</h3>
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
                href="https://github.com/nova-chrome/council-of-suburban-dads"
                target="_blank"
                rel="noopener"
              >
                Read the code and judge's guide ↗
              </a>
            </div>
            <p className="field-note">
              The forbidden agenda intentionally fails once with
              NonRetriableError. Bobby's “craft” and “heart” policies are
              deterministic fixtures; your reaction is recorded as a real Agent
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
