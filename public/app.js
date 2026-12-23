const dads = [
  { id: 'hank', name: 'Hank', title: 'The practical one', idle: 'A good joke needs a solid foundation. And proper maintenance.' },
  { id: 'dale', name: 'Dale', title: 'The suspicious one', idle: 'Already questioning who assigned this topic. And why.' },
  { id: 'bill', name: 'Bill', title: 'The sentimental one', idle: 'Just happy somebody invited him to something.' },
];
const $ = id => document.getElementById(id);
const terminal = new Set(['revealed', 'cancelled', 'expired', 'failed']);
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
const numbers = new Intl.NumberFormat();
let session = null;
let busy = false;
let lastSeatRender = '';
let lastMinutesRender = '';
let pollTimer;
let disposed = false;

function escape(text) {
  return String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function seat(dad) {
  const candidate = session?.candidates.find(item => item.dadId === dad.id);
  const winner = session?.winner === dad.id;
  const ended = session && terminal.has(session.status);
  const status = winner ? 'Bobby’s pick' : candidate ? 'Joke submitted' : ended ? 'Meeting adjourned' : session ? 'Preparing a joke' : 'Ready for the council';
  const check = candidate ? '<path d="m4 8 3 3 5-6"/>' : '<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1"/>';
  return `<article class="dad-seat${winner ? ' is-winner' : ''}" aria-labelledby="name-${dad.id}">
    <div class="portrait portrait-${dad.id}" aria-hidden="true"><span>${dad.name.charAt(0)}</span><span class="nameplate-note">${{ hank: 'Propane & proper puns', dale: 'Question everything', bill: 'Glad to be here' }[dad.id]}</span></div>
    <div class="seat-body"><div class="seat-identity"><h3 id="name-${dad.id}">${dad.name}</h3>${winner ? '<span class="winner-label">Winner</span>' : ''}</div>
      <p class="dad-title">${dad.title}</p>
      <p class="seat-copy${candidate ? '' : ' is-empty'}">${candidate ? escape(candidate.setup) : dad.idle}${candidate?.punchline ? `<span class="candidate-punchline">${escape(candidate.punchline)}</span>` : ''}</p>
      <p class="seat-status"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${check}</svg>${status}</p>
    </div></article>`;
}

function setText(id, text) { if ($(id).textContent !== text) $(id).textContent = text; }
function show(id, visible) { $(id).hidden = !visible; }
function error(message = '') { setText('error', message); show('error', Boolean(message)); }

function remember(id) {
  const url = new URL(location.href);
  url.searchParams.set('meeting', id);
  history.replaceState(null, '', url);
}

function accept(next) {
  if (session?.id === next.id && session.updatedAt > next.updatedAt) return;
  session = next;
  remember(next.id);
  render();
}

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers }, signal: AbortSignal.timeout(8000) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The meeting could not be reached. Reload and try again.');
  return data;
}

async function mutate(path, data = {}) {
  if (busy) return;
  busy = true;
  error();
  render();
  try { accept(await api(path, { method: 'POST', body: JSON.stringify(data) })); }
  catch (problem) { error(problem.message || 'Connection lost. Keep pnpm dev running and try again.'); }
  finally { busy = false; render(); schedulePoll(100); }
}

function render() {
  const key = JSON.stringify([session?.id, session?.status, session?.candidates, session?.winner]);
  if (key !== lastSeatRender) { $('dad-seats').innerHTML = dads.map(seat).join(''); lastSeatRender = key; }
  const active = session && !terminal.has(session.status);
  show('top-cue-button', session?.status === 'awaiting_cue');
  $('start-button').disabled = busy || Boolean(active);
  setText('start-button', busy && !session ? 'Summoning the dads…' : active ? 'Council in session' : session ? 'Convene another council' : 'Convene the council');
  const statusText = {
    queued: 'The dads have been summoned', gathering: 'Preparing three submissions', judging: 'Bobby is deliberating',
    awaiting_cue: 'The council has a winner', countdown: 'Here comes the punchline', revealed: 'Meeting accomplished',
    cancelled: 'Meeting adjourned', expired: 'The dads went home', failed: 'The meeting hit a problem',
  };
  setText('meeting-state', session ? statusText[session.status] : 'Waiting by the fence');
  renderProof();
  show('revise-button', session?.status === 'queued');
  $('revise-button').disabled = busy;
  show('retry-button', session?.status === 'failed' || (session?.status === 'queued' && Date.now() - session.updatedAt > 30000));
  $('retry-button').disabled = busy;
  $('invalid-button').disabled = busy || Boolean(active);
  if (!session) return;
  show('delivery', true);
  show('minutes-panel', true);
  setText('announcement', statusText[session.status]);
  const pendingCue = session.status === 'awaiting_cue' && session.cuedAt;
  show('cue-button', session.status === 'awaiting_cue');
  $('cue-button').disabled = busy || Boolean(pendingCue);
  const winnerName = dads.find(dad => dad.id === session.winner)?.name || 'the winner';
  $('top-cue-button').disabled = busy || Boolean(pendingCue);
  setText('top-cue-button', pendingCue ? 'Preparing the punchline…' : `Ask ${winnerName} why`);
  const nextStep = {
    queued: 'The agenda is settling. You can revise it before the dads start.',
    gathering: `Collecting jokes: ${session.candidates.length} of 3 submitted.`,
    judging: 'All three jokes are in. Bobby is choosing his favourite.',
    awaiting_cue: pendingCue ? 'Your cue is saved. The punchline is on its way.' : `Bobby picked ${winnerName}. It’s your turn: ask why to hear the punchline.`,
    countdown: 'The winning dad is taking a three-second dramatic pause.',
    revealed: 'The joke is delivered. Rate Bobby’s choice below, or convene another council.',
    cancelled: 'Meeting adjourned. You can convene another council.',
    expired: 'The cue window ended. Convene another council when you’re ready.',
    failed: 'The workflow stopped. Resume the saved meeting or convene another council.',
  };
  setText('next-step', nextStep[session.status]);
  setText('cue-button', pendingCue ? `Giving ${winnerName} the floor…` : `I don't know, ${winnerName}. Why?`);
  show('cancel-button', Boolean(active));
  $('cancel-button').disabled = busy;
  setText('cancel-button', ['queued', 'gathering', 'judging'].includes(session.status) ? 'Adjourn the meeting' : "Please don't");
  show('punchline', session.status === 'revealed');
  show('reactions', session.status === 'revealed');
  show('countdown', session.status === 'countdown');
  show('delivery-actions', Boolean(active));

  if (session.verdict) {
    setText('verdict', session.verdict);
    setText('judge-note', session.status === 'cancelled' ? 'The verdict stands. The punchline stays classified.' : 'A unanimous decision. Bobby was the only voter.');
  } else {
    setText('verdict', session.status === 'judging' ? 'Okay. Give me a second. There’s a lot to unpack here.' : session.status === 'cancelled' ? 'Meeting’s over. I’m going inside.' : 'The dads are working on it. I’ve got very medium expectations.');
    setText('judge-note', 'Bobby compares two scripted judging policies. Your reaction scores his choice.');
  }
  let label = 'The council is at work';
  let heading = 'Good things take a few dad seconds.';
  let note = session.status === 'judging' ? 'All three submissions are in. Bobby is choosing a winner.' : 'Three separate dad workflows are preparing their jokes.';
  if (['awaiting_cue', 'countdown', 'revealed'].includes(session.status)) {
    label = `${winnerName} has the floor`;
    heading = session.setup;
    note = session.status === 'awaiting_cue' ? 'You know your part. Ask why, or spare yourself.' : session.status === 'countdown' ? 'A three-second durable pause. The winner insists it helps.' : `${winnerName} would like to thank the council for this opportunity.`;
  } else if (session.status === 'cancelled') {
    label = 'Meeting adjourned'; heading = 'A rare victory for good judgment.'; note = 'You stopped the joke. Its punchline was never released.';
  } else if (session.status === 'expired') {
    label = 'Meeting expired'; heading = 'Nobody asked why. The dads went home.'; note = 'Convene another council when you’re ready for the punchline.';
  } else if (session.status === 'failed') {
    label = 'Meeting interrupted'; heading = 'The council couldn’t finish this one.'; note = session.error;
  } else if (session.status === 'queued') {
    note = Date.now() - session.updatedAt > 30000 ? 'This meeting has not started. Use “Resume saved meeting” above to retry it.' : 'Your meeting is saved. The agenda settles for three seconds, then the dads begin.';
  }
  setText('delivery-label', label);
  setText('delivery-heading', heading);
  setText('delivery-note', note);
  setText('punchline', session.punchline || '');
  for (const button of document.querySelectorAll('[data-rating]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.rating) === session.rating));
    button.disabled = busy || session.rating !== null;
  }
  setText('rating-note', session.workflow?.evaluation?.status === 'scored' ? 'Agent Eval recorded in Inngest. Bobby will take it personally.' : session.workflow?.evaluation?.status === 'unrated' ? 'The two-minute scoring window closed. You can still hear the joke.' : session.rating ? 'Reaction saved. Recording the Agent Eval…' : 'Your first reaction scores Bobby’s judging policy. Rate within two minutes.');
  const minuteKey = JSON.stringify(session.minutes);
  if (minuteKey !== lastMinutesRender) {
    $('minutes-list').innerHTML = session.minutes.map(item => `<li><time datetime="${new Date(item.createdAt).toISOString()}">${escape(clock.format(item.createdAt))}</time><span>${escape(item.text)}</span></li>`).join('');
    setText('minutes-count', `(${numbers.format(session.minutes.length)})`);
    lastMinutesRender = minuteKey;
  }
  updateCountdown();
}

function renderProof() {
  const w = session?.workflow || {};
  const started = Boolean(w.runControls);
  const submitted = session?.candidates?.length || 0;
  const proof = [
    ['Durable steps', 'Saved work survives retries.', started],
    ['Fail fast', 'Invalid agendas stop without retries.', started || session?.status === 'failed'],
    ['Invoke', 'Bobby judges in an independent child run.', Boolean(session?.verdict)],
    ['Wait for event', 'The winner waits for your “Why?”', Boolean(session?.cuedAt)],
    ['Sleep + cancel', 'A cancellable, durable dramatic pause.', ['countdown', 'revealed', 'cancelled'].includes(session?.status)],
    ['Concurrency keys', 'Joke-writing steps have a visitor lane. Waiting for Why never reserves that lane.', submitted > 0],
    ['Throttling', 'At most three dad runs start per six seconds.', submitted > 0],
    ['Debounce', `Three quiet seconds; latest agenda wins. Revision ${w.startedRevision || w.revision || 1}.`, started],
    ['Fan-out', 'Three events, three independent dad runs.', submitted === 3],
    ['Priority', `${w.tier === 'vip' ? 'VIP chair: +120 seconds' : 'Regular chair'} in the work queue.`, started],
    ['Batching', `${w.archivedEvents || 0} submission records archived in batches of up to three.`, w.archivedEvents >= 3],
    ['Agent Evals', w.evaluation ? `${w.evaluation.variant} policy · ${w.evaluation.status}` : 'Two judging policies; your reaction scores the chosen variant.', Boolean(w.evaluation)],
  ];
  $('proof-grid').innerHTML = proof.map(([name, description, done], index) => `<div class="proof-item${done ? ' is-done' : ''}"><span>${done ? '✓' : String(index + 1).padStart(2, '0')}</span><div><h3>${name}</h3><p>${escape(description)}</p></div></div>`).join('');
  setText('proof-count', session ? `${proof.filter(item => item[2]).length} / 12 observed in this meeting` : 'The council’s unnecessary machinery');
}

function updateCountdown() {
  if (session?.status === 'countdown' && session.revealAt) {
    const remaining = Math.max(0, Math.ceil((session.revealAt - Date.now()) / 1000));
    setText('countdown', remaining ? numbers.format(remaining) : '…');
  }
}

async function poll() {
  if (disposed) return;
  if (!session || busy) { schedulePoll(700); return; }
  const id = session.id;
  try {
    const next = await api(`/api/sessions/${encodeURIComponent(id)}`);
    if (!busy && session?.id === id) accept(next);
    if (next.status === 'queued' && Date.now() - next.createdAt > 5000) {
      const health = await api('/api/health');
      if (health.workflowError) error(health.workflowError);
    }
  } catch (problem) { error(problem.message || 'Connection lost. Keep pnpm dev running; this meeting is saved.'); }
  if (session && terminal.has(session.status) && !['awaiting-reaction'].includes(session.workflow?.evaluation?.status) && (session.workflow?.archivedEvents >= 3 || session.status !== 'revealed')) return;
  schedulePoll(session && terminal.has(session.status) ? 2500 : 900);
}

function schedulePoll(delay = 600) { clearTimeout(pollTimer); if (!disposed) pollTimer = setTimeout(poll, delay); }

$('topic-form').addEventListener('submit', event => {
  event.preventDefault();
  if (session && !terminal.has(session.status)) return;
  void mutate('/api/sessions', { requestId: crypto.randomUUID(), topic: $('topic').value, tier: $('vip').checked ? 'vip' : 'regular' });
});
$('revise-button').addEventListener('click', () => { if (session?.status === 'queued') void mutate(`/api/sessions/${session.id}/topic`, { topic: $('topic').value }); });
$('retry-button').addEventListener('click', () => { if (session) void mutate(`/api/sessions/${session.id}/retry`); });
$('invalid-button').addEventListener('click', () => { if (!session || terminal.has(session.status)) void mutate('/api/sessions', { requestId: crypto.randomUUID(), scenario: 'invalid-agenda' }); });
$('cue-button').addEventListener('click', () => { if (session) void mutate(`/api/sessions/${session.id}/cue`); });
$('top-cue-button').addEventListener('click', () => { if (session) void mutate(`/api/sessions/${session.id}/cue`); });
$('cancel-button').addEventListener('click', () => { if (session) void mutate(`/api/sessions/${session.id}/cancel`); });
for (const button of document.querySelectorAll('[data-rating]')) {
  button.addEventListener('click', () => { if (session) void mutate(`/api/sessions/${session.id}/rating`, { rating: Number(button.dataset.rating) }); });
}
let ticker = setInterval(updateCountdown, 250);
window.addEventListener('pagehide', () => { disposed = true; clearTimeout(pollTimer); clearInterval(ticker); });
window.addEventListener('pageshow', () => {
  if (!disposed) return;
  disposed = false;
  ticker = setInterval(updateCountdown, 250);
  void poll();
});

render();
const savedId = new URL(location.href).searchParams.get('meeting');
if (savedId) {
  try { accept(await api(`/api/sessions/${encodeURIComponent(savedId)}`)); }
  catch (problem) { error(problem.message); }
}
schedulePoll();
