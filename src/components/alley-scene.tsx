import type { PublicSession } from "../session";

type Dad = "hank" | "dale" | "bill" | "bobby";
const names: Record<Dad, string> = {
  hank: "Hank",
  dale: "Dale",
  bill: "Bill",
  bobby: "Bobby",
};

/** Original vector artwork, split into characters so the real workflow can direct the scene. */
export function Character({
  who,
  talking = false,
}: {
  who: Dad;
  talking?: boolean;
}) {
  const skin = who === "dale" ? "#e8b183" : "#efbb91";
  return (
    <svg
      viewBox="0 0 180 290"
      fill="none"
      aria-hidden="true"
      className={`character character-${who}${talking ? " is-talking" : ""}`}
    >
      <g
        stroke="#353d35"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <ellipse
          cx="90"
          cy="275"
          rx="58"
          ry="8"
          fill="#454c32"
          opacity=".14"
          stroke="none"
        />
        {who === "bobby" ? (
          <>
            <path d="M46 232h92v36H46z" fill="#ba5b3d" />
            <path d="M42 227h100v11H42z" fill="#fbedd1" />
            <path d="M65 244h52v9H65z" fill="#e5b97e" />
            <path
              d="m65 205-4 43 23 2 7-36m13-5 5 40 24-4-10-44"
              fill="#b6a17c"
            />
            <path
              d="m61 247-8 15q15 9 33 1l-2-15m25 0 1 16q23 6 31-6l-10-13"
              fill="#f4eed9"
            />
            <path
              d="M59 144q-15 12-17 43l16 7 11-30m49-19q19 9 20 36l-15 11-12-32"
              fill={skin}
            />
            <path d="M67 132q23-12 45 0l15 68q-33 22-67 3z" fill="#bc6549" />
            <path d="m64 139-9 22 16 7m43-30 12 24-14 9" fill="#bc6549" />
            <path d="M78 124v15q11 10 22-1v-15" fill={skin} />
            <path
              d="M53 82q-3-31 34-34 40-1 42 33l-3 30q-7 26-35 25-27-1-34-25z"
              fill={skin}
            />
            <path
              d="M54 80q-5-32 34-35 32-1 40 25-31-7-47 0l-12-5-6 17"
              fill="#d5b75c"
            />
            <path
              d="M54 91q-14-5-10 9 2 9 12 7m70-16q13-4 10 9-2 9-11 6"
              fill={skin}
            />
            <path d="m88 96-4 10 9 2m-16 10q14 8 27-2" />
            <path d="M72 91h5m27 0h5" strokeWidth="4" />
          </>
        ) : (
          <>
            <path
              d={
                who === "bill"
                  ? "m62 197-5 65h27l9-51 5 51h26l-5-66"
                  : "m65 190-5 72h25l8-57 7 57h23l-8-72"
              }
              fill={
                who === "hank"
                  ? "#547b8b"
                  : who === "dale"
                    ? "#747b59"
                    : "#77819a"
              }
            />
            <path
              d="m59 258-11 13q17 8 37 0v-13m15 0-1 14q21 7 34-2l-12-12"
              fill="#584c3d"
            />
            <path
              d={
                who === "bill"
                  ? "M58 119q-24 20-21 66l15 2 13-43m57-24q22 15 20 64l-16 5-12-42"
                  : "M64 113q-19 12-23 65l16 5 14-49m41-20q24 12 25 64l-16 4-12-47"
              }
              fill={skin}
            />
            <path
              d="M41 177q-8 23 3 28 13 2 13-24m65-3q-3 27 10 25 12-5 5-25"
              fill={skin}
            />
            <path
              d={
                who === "bill"
                  ? "M62 116q27-11 54 2 22 34 15 82-39 15-81-1-1-48 12-83Z"
                  : "M66 109q25-10 46 2l15 83q-38 12-70-1z"
              }
              fill={
                who === "hank"
                  ? "#f6edcf"
                  : who === "dale"
                    ? "#c78a48"
                    : "#9f4f3c"
              }
            />
            {who === "hank" && (
              <>
                <path d="m67 111 21 14 23-13M90 127v65m-22-43h15v18H68z" />
                <path d="m62 125-7 22 14 5m47-25 9 21-14 5" fill="#f6edcf" />
                <path d="M73 151h6" />
              </>
            )}
            {who === "dale" && (
              <>
                <path d="m66 112 23 13 23-12M90 125v68m13-45h12v15h-12z" />
                <path d="m65 123-8 19 12 6m47-23 8 17-13 6" fill="#c78a48" />
              </>
            )}
            {who === "bill" && (
              <>
                <path d="m64 119 24 11 24-11m-54 47 7-22m52 0 9 23" />
                <path d="M86 139h12" stroke="#c97c62" />
              </>
            )}
            <path d="M79 97v19q12 12 23-1V96" fill={skin} />
            <g className="character-head">
              <path
                d={
                  who === "bill"
                    ? "M62 50q7-21 30-18 29 0 30 28l-2 33q-9 27-29 25-25-1-31-28z"
                    : who === "dale"
                      ? "M70 48q24-17 40 3l6 40q-9 24-25 19-21-3-24-29z"
                      : "M61 42q26-19 51 4l6 40q-6 25-27 27-25-1-31-27z"
                }
                fill={skin}
              />
              <path
                d="M61 68q-10-6-10 7 0 11 12 11m54-18q11-6 11 7-1 11-11 11"
                fill={skin}
              />
              {who === "hank" && (
                <>
                  <path
                    d="M62 60V43q6-22 32-19 27 0 23 34l-10-15-33 1-4 17"
                    fill="#65513d"
                  />
                  <path
                    d="M64 64h23v16H65zm31 0h22v16H95zm-8 5h8"
                    fill="#eee6c9"
                    fillOpacity=".35"
                  />
                  <path d="m89 76-3 11 9 1m-15 11h21" />
                  <path d="M74 70h2m28 0h2" strokeWidth="3.5" />
                </>
              )}
              {who === "dale" && (
                <>
                  <path d="M65 55h54l-8-26H73z" fill="#bd984e" />
                  <path d="M58 53h73v9H58z" fill="#66835b" />
                  <path
                    d="M67 69h22v13H69zm25 0h23v13H93zm-3 4h4"
                    fill="#444b3e"
                  />
                  <path d="m91 82-2 9 9 1m-19 9 21-2" />
                </>
              )}
              {who === "bill" && (
                <>
                  <path
                    d="M62 63q-9-25 14-30M109 35q16 3 13 30"
                    stroke="#78503c"
                    strokeWidth="7"
                  />
                  <path d="m72 70 9-2m22 1 8 3m-23 6-4 12 10 1m-15 12q12-8 22 1" />
                  <path d="M77 77h1m29 1h1" strokeWidth="4" />
                </>
              )}
              <path
                className="talk-mouth"
                d="M81 97q11 17 22-1z"
                fill="#5c3f32"
              />
            </g>
            <path d="M44 177h13v22H44z" fill="#e3d6a9" />
            <path d="M45 179h11m-7 5h4" stroke="#7d8e72" />
            {who === "hank" && (
              <path d="M59 194h67" stroke="#6e5841" strokeWidth="5" />
            )}
          </>
        )}
      </g>
    </svg>
  );
}

export function TopicProp({ topic }: { topic: string }) {
  return (
    <svg viewBox="0 0 100 85" fill="none" aria-hidden="true">
      <g
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {topic === "lawnmowers" ? (
          <>
            <path d="m32 48-9-30H8m18 8 10-3" />
            <path d="M24 49h49l15 17H18z" fill="#c87548" />
            <path d="M42 49V37h23v12" fill="#69816a" />
            <circle cx="31" cy="68" r="10" fill="#434d41" />
            <circle cx="74" cy="68" r="10" fill="#434d41" />
            <circle cx="31" cy="68" r="3" fill="#ead8b0" />
            <circle cx="74" cy="68" r="3" fill="#ead8b0" />
            <path d="M49 38v-6h10" />
          </>
        ) : topic === "grilling" ? (
          <>
            <path d="m37 49-8 28m35-28 10 28m-41-8h37" />
            <path d="M18 32h63q-1 25-31 25-29-1-32-25Z" fill="#b45d43" />
            <path d="M18 31q3-23 31-23 29 0 32 23z" fill="#486b59" />
            <path d="M43 8V3h14v5m25 28h9" />
            <circle cx="73" cy="76" r="6" fill="#434d41" />
            <path d="M38 30h23" stroke="#ead8b0" />
          </>
        ) : (
          <>
            <rect x="25" y="7" width="51" height="67" rx="5" fill="#f6ebcc" />
            <rect x="34" y="18" width="33" height="23" rx="2" fill="#c0cfaa" />
            <path d="M44 25h10l-7 10m13-10v10m-20 18h3m16 0h3" />
            <circle cx="50" cy="62" r="4" />
          </>
        )}
      </g>
    </svg>
  );
}

function Landscape() {
  return (
    <svg
      className="landscape"
      viewBox="0 0 1200 520"
      preserveAspectRatio="xMidYMax slice"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="fence"
          y="182"
          width="49"
          height="180"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M1 180V13L24 1l24 12v167"
            fill="#d1ad79"
            stroke="#9e805c"
            strokeWidth="1.5"
          />
          <path
            d="M12 34v107m25-117v114M22 53l-3 25 5 17-2 32"
            stroke="#b49165"
            strokeWidth="1"
          />
        </pattern>
      </defs>
      <path fill="#c3d9cd" d="M0 0h1200v520H0z" />
      <circle cx="997" cy="99" r="54" fill="#f8df99" />
      <circle cx="997" cy="99" r="71" stroke="#e9dfac" strokeWidth="1" />
      <g fill="#e8eee0">
        <path d="M86 72q8-19 26-9 10-25 32-10 24-5 29 19z" />
        <path d="M657 52q13-15 25-6 6-22 25-12 18-3 24 18z" />
      </g>
      <g stroke="#899e83" strokeWidth="2" fill="#a2b49a">
        <path d="M0 193q48-63 87-18 24-80 78-26 33-62 81-14 42-54 84 10 39-35 65 48m346 0q28-46 60-20 22-60 64-32 46-60 76-3 37-68 81-23 42-46 85 24 31-28 54 0v75H0z" />
      </g>
      <g stroke="#8f9477" strokeWidth="2">
        <path d="M188 183v-67h187v67" fill="#ead8ac" />
        <path d="m167 117 116-65 117 65z" fill="#9b7560" />
        <path d="M320 71V39h22v45" fill="#a77d61" />
        <path d="M213 138h27v40h-27zm89-4h38v30h-38z" fill="#a2b7aa" />
        <path d="M321 134v30m-19-15h38" />
        <path d="M951 181V139h209v42" fill="#e3c997" />
        <path d="m930 139 121-66 123 66z" fill="#9c8170" />
        <path d="M991 151h27v30h-27zm77 0h40v30h-40z" fill="#9eb2a3" />
      </g>
      <path
        d="M568 0v191m-21-172h72m-61 15h50"
        stroke="#6d7867"
        strokeWidth="5"
      />
      <path
        d="M0 38q274 67 558-10 304 46 642-6"
        stroke="#707e6d"
        strokeWidth="1.5"
      />
      <path d="M0 182h1200v180H0z" fill="url(#fence)" />
      <path d="M0 231h1200M0 317h1200" stroke="#a1815b" strokeWidth="10" />
      <path d="M0 235h1200M0 321h1200" stroke="#e1c18c" strokeWidth="3" />
      <path d="M0 359q394-18 1200 0v161H0z" fill="#a7b37c" />
      <path d="M0 424q453-30 1200-5v101H0z" fill="#cec394" />
      <path d="M0 478q435-36 1200-3" stroke="#b6ac80" strokeWidth="2" />
      <g stroke="#798d5c" strokeWidth="2">
        <path d="m81 395-5-12m5 12 8-8m1003-9-6-15m6 15 9-8m-337 30-6-10m6 10 5-13m-540 6-5-9m5 9 6-11" />
      </g>
      <g transform="translate(1070 219)" stroke="#8e825d" strokeWidth="2">
        <path d="M0 124V15m4 110V13m-9 10h15" />
        <path
          d="M-12 12q-8-33-17-44m22 49q2-36 17-51m-10 53q26-29 36-25"
          stroke="#708761"
          strokeWidth="13"
        />
        <path d="M-23 96h47l-8 33h-31z" fill="#b67850" />
      </g>
      <path
        d="M6 365q16-37 35-37 19 13 18 40m1094-9q-9-32 14-44 23-4 34 26"
        fill="#81965f"
      />
    </svg>
  );
}

export default function AlleyScene({
  session,
  topic,
  setTopic,
  vip,
  setVip,
  countdown,
  locked,
  chairLocked,
}: {
  session: PublicSession | null;
  topic: string;
  setTopic: (topic: string) => void;
  vip: boolean;
  setVip: (vip: boolean) => void;
  countdown: number;
  locked: boolean;
  chairLocked: boolean;
}) {
  const status = session?.status ?? "idle";
  const closeup = ["awaiting_cue", "countdown", "revealed"].includes(status);
  const gone = status === "cancelled" || status === "expired";
  const line =
    status === "countdown"
      ? countdown > 0
        ? [
            "",
            "Absolutely committed to the bit.",
            "An uncomfortable amount of eye contact.",
            "Wait for it.",
          ][Math.min(countdown, 3)]
        : "Still holding. A professional."
      : status === "revealed"
        ? session?.punchline
        : status === "awaiting_cue"
          ? session?.setup
          : status === "judging"
            ? "Okay. There’s a lot to unpack here."
            : status === "gathering"
              ? `${session?.candidates.length ?? 0} of 3 jokes filed. Quality still unconfirmed.`
              : status === "queued"
                ? "Any objections to the agenda? You have three seconds."
                : status === "cancelled"
                  ? "For once, nobody had to hear the punchline."
                  : status === "expired"
                    ? "Nobody asked why. We took the hint."
                    : status === "failed"
                      ? session?.workflow.rejectedAgenda
                        ? "Outside our jurisdiction. No dads were summoned."
                        : "Technical difficulties. Even the alley has them."
                      : "Yep. This meeting could’ve been a barbecue.";
  const speaker = closeup && session?.winner ? names[session.winner] : "Bobby";
  return (
    <div
      className={`alley${gone ? " is-adjourned" : ""}`}
      data-status={status}
      data-closeup={closeup}
    >
      <Landscape />
      <div className="scene-location">
        <span className="live-dot" /> Arlen, TX <span>•</span> The alley{" "}
        <span className="scene-weather">87° & mildly concerned</span>
      </div>
      <div
        className={`scene-dialogue${status === "revealed" ? " is-punchline" : ""}`}
        key={`${session?.id}-${status}`}
      >
        <span className="dialogue-speaker">
          {gone ? "End scene" : speaker}
          {status === "countdown" && " · dramatic pause"}
        </span>
        <p>{line}</p>
        {status === "countdown" && (
          <span className="pause-beats" aria-hidden="true">
            {[3, 2, 1].map((n) => (
              <i className={countdown <= n ? "is-beat" : ""} key={n} />
            ))}
          </span>
        )}
        {status === "revealed" && (
          <span className="scene-aside">
            {session?.winner === "bill"
              ? "[ Bobby considers a concerned slow clap. ]"
              : "[ Somewhere, a cricket files a complaint. ]"}
          </span>
        )}
      </div>
      <div className="cast" id="dad-seats">
        {(["hank", "dale", "bill", "bobby"] as const).map((who) => {
          const submitted = session?.candidates.some((c) => c.dadId === who);
          const winner = session?.winner === who;
          return (
            <div
              className={`cast-member cast-${who}${winner ? " is-winner" : ""}`}
              key={who}
            >
              {submitted && !closeup && (
                <span className="filed-note">✓ Joke filed</span>
              )}
              <Character
                who={who}
                talking={
                  (status === "revealed" && winner) ||
                  (who === "bobby" && status === "judging")
                }
              />
              <div
                className="cast-name"
                id={who === "bobby" ? "judge-name" : `name-${who}`}
              >
                {names[who]}
                <span>
                  {winner
                    ? "Has the floor"
                    : who === "bobby"
                      ? "The final authority"
                      : who === "hank"
                        ? "Propane & principles"
                        : who === "dale"
                          ? "Trusts nobody"
                          : "Happy to be here"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="alley-props" aria-label="Choose an agenda from the alley">
        {(["lawnmowers", "grilling", "thermostats"] as const).map((value) => (
          <button
            type="button"
            key={value}
            className={`scene-prop prop-${value}`}
            aria-label={`Choose ${value}`}
            aria-pressed={topic === value}
            onClick={() => setTopic(value)}
            disabled={locked}
          >
            <TopicProp topic={value} />
            <span>
              {value === "lawnmowers"
                ? "The lawn"
                : value === "grilling"
                  ? "The grill"
                  : "Thermostat"}
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className={`chair-prop${vip ? " is-vip" : ""}`}
        aria-label="Bring the good folding chair"
        aria-pressed={vip}
        disabled={chairLocked}
        onClick={() => setVip(!vip)}
      >
        <svg viewBox="0 0 110 110" fill="none" aria-hidden="true">
          <g
            stroke="#444b39"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              d="m28 43 42 57m7-57-49 57M31 13l-3 49h51l-3-49z"
              fill={vip ? "#dcaa52" : "#f2dfb4"}
            />
            <path d="M26 59h57v12H26z" fill={vip ? "#dcaa52" : "#f2dfb4"} />
            <path
              d="M36 24h34m-35 9h36m-36 9h36"
              stroke={vip ? "#9b723a" : "#b6a17a"}
            />
          </g>
        </svg>
        <span>{vip ? "Good chair ✓" : "Your chair ↗"}</span>
      </button>
      {gone && (
        <div className="adjourned-stamp">
          Adjourned<span>The alley will recover</span>
        </div>
      )}
      <div className="scene-caption" aria-hidden="true">
        {status === "countdown"
          ? "[ crickets intensify ]"
          : status === "revealed"
            ? "[ hold for groans ]"
            : gone
              ? "[ screen door slams ]"
              : "[ distant lawnmower noises ]"}
      </div>
    </div>
  );
}
