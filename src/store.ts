import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { DadId, Joke } from "./fixtures";

export type Status = "queued" | "gathering" | "judging" | "awaiting_cue" | "countdown" | "revealed" | "cancelled" | "expired" | "failed";
export type SessionRow = {
  id: string; topic: string; status: Status; winner: DadId | null;
  verdict: string | null; created_at: number; updated_at: number;
  expires_at: number | null; cued_at: number | null; reveal_at: number | null;
  rating: number | null; error: string | null;
};
export type MeetingOptions = { userId?: string; tier?: "regular" | "vip" };
export type Snapshot = Record<string, Record<string, string | number | null>[]>;
type CandidateRow = { dad_id: DadId; setup: string; punchline: string; };
type MinuteRow = { key: string; text: string; created_at: number; };
type OutboxRow = { id: string; name: string; payload: string; };

export class ActionError extends Error {
  constructor(message: string, readonly status = 409) { super(message); }
}

const terminal = new Set<Status>(["revealed", "cancelled", "expired", "failed"]);

export class CouncilStore {
  readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY, topic TEXT NOT NULL, status TEXT NOT NULL,
        winner TEXT, verdict TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
        expires_at INTEGER, cued_at INTEGER, reveal_at INTEGER, rating INTEGER, error TEXT
      );
      CREATE TABLE IF NOT EXISTS candidates (
        request_id TEXT NOT NULL REFERENCES sessions(id), dad_id TEXT NOT NULL,
        setup TEXT NOT NULL, punchline TEXT NOT NULL, PRIMARY KEY(request_id, dad_id)
      );
      CREATE TABLE IF NOT EXISTS minutes (
        request_id TEXT NOT NULL REFERENCES sessions(id), key TEXT NOT NULL,
        text TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(request_id, key)
      );
      CREATE TABLE IF NOT EXISTS outbox (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, payload TEXT NOT NULL, delivered_at INTEGER
      );
      CREATE TABLE IF NOT EXISTS metadata (
        request_id TEXT NOT NULL REFERENCES sessions(id), key TEXT NOT NULL,
        value TEXT NOT NULL, PRIMARY KEY(request_id, key)
      );
      CREATE TABLE IF NOT EXISTS runtime_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
  }

  private transaction<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try { const result = fn(); this.db.exec("COMMIT"); return result; }
    catch (error) { this.db.exec("ROLLBACK"); throw error; }
  }

  recoverLocalEngine(engineId: string) {
    return this.transaction(() => {
      const previous = this.db.prepare("SELECT value FROM runtime_settings WHERE key = 'dev-engine'").get() as { value: string } | undefined;
      if (previous?.value === engineId) return 0;
      const interrupted = this.db.prepare("SELECT id FROM sessions WHERE status IN ('queued', 'gathering', 'judging', 'awaiting_cue', 'countdown')").all() as { id: string }[];
      for (const row of interrupted) {
        this.fail(row.id, "The local workflow server restarted. Resume this saved meeting to continue.");
        this.minute(row.id, `engine-restarted-${engineId}`, "The local workflow server restarted; this saved meeting can be resumed.");
      }
      this.db.prepare("INSERT INTO runtime_settings(key, value) VALUES ('dev-engine', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(engineId);
      return interrupted.length;
    });
  }

  get(id: string): SessionRow {
    const row = this.db.prepare("SELECT * FROM sessions WHERE id = ?").get(id) as SessionRow | undefined;
    if (!row) throw new ActionError("This meeting was not found. Start a new council.", 404);
    return row;
  }

  private enqueue(id: string, name: string, requestId: string, extra: Record<string, unknown> = {}) {
    this.db.prepare("INSERT OR IGNORE INTO outbox(id, name, payload) VALUES (?, ?, ?)")
      .run(id, name, JSON.stringify({ requestId, ...extra }));
  }

  create(id: string, topic: string, options: MeetingOptions = {}) {
    return this.transaction(() => {
      const now = Date.now();
      this.db.prepare("INSERT OR IGNORE INTO sessions(id, topic, status, created_at, updated_at) VALUES (?, ?, 'queued', ?, ?)")
        .run(id, topic, now, now);
      if (this.get(id).topic !== topic) throw new ActionError("That meeting ID already has another topic.");
      const existing = this.metadata(id);
      if (!existing.userId) {
        this.setMetadata(id, "userId", options.userId ?? id);
        this.setMetadata(id, "tier", options.tier ?? "regular");
        this.setMetadata(id, "revision", 1);
      }
      const meta = this.metadata(id);
      this.minute(id, "requested", `The council has been summoned. Topic: ${topic}.`);
      this.enqueue(`request-${id}-1`, "council/session.requested", id, { userId: meta.userId, tier: meta.tier, revision: 1 });
      return this.publicSession(id);
    });
  }

  minute(id: string, key: string, text: string) {
    this.db.prepare("INSERT OR IGNORE INTO minutes(request_id, key, text, created_at) VALUES (?, ?, ?, ?)")
      .run(id, key, text, Date.now());
  }

  active(id: string) { return !terminal.has(this.get(id).status); }

  start(id: string) {
    this.db.prepare("UPDATE sessions SET status = 'gathering', updated_at = ? WHERE id = ? AND status = 'queued'").run(Date.now(), id);
    if (this.active(id)) this.minute(id, "gathering", `Hank, Dale, and Bill are preparing their ${this.get(id).topic} jokes.`);
    return this.active(id);
  }

  saveCandidate(id: string, joke: Joke) {
    if (!this.active(id)) return false;
    this.db.prepare("INSERT OR IGNORE INTO candidates(request_id, dad_id, setup, punchline) VALUES (?, ?, ?, ?)")
      .run(id, joke.dadId, joke.setup, joke.punchline);
    const name = { hank: "Hank", dale: "Dale", bill: "Bill" }[joke.dadId];
    this.minute(id, `submitted-${joke.dadId}`, `${name} submitted his joke to Bobby.`);
    return true;
  }

  candidates(id: string): Joke[] {
    const rows = this.db.prepare("SELECT dad_id, setup, punchline FROM candidates WHERE request_id = ? ORDER BY dad_id").all(id) as CandidateRow[];
    return rows.map(row => ({ dadId: row.dad_id, setup: row.setup, punchline: row.punchline }));
  }

  judging(id: string) {
    this.db.prepare("UPDATE sessions SET status = 'judging', updated_at = ? WHERE id = ? AND status = 'gathering'").run(Date.now(), id);
    if (this.active(id)) this.minute(id, "judging", "All three jokes are in. Bobby is reviewing the submissions.");
    return this.active(id);
  }

  verdict(id: string, winner: DadId, text: string, ttl: number) {
    this.db.prepare("UPDATE sessions SET status = 'awaiting_cue', winner = ?, verdict = ?, expires_at = ?, updated_at = ? WHERE id = ? AND status = 'judging'")
      .run(winner, text, Date.now() + ttl, Date.now(), id);
    if (this.get(id).status === "awaiting_cue") this.minute(id, "verdict", `Bobby chose ${winner[0].toUpperCase() + winner.slice(1)}. Waiting for you to ask why.`);
    return this.get(id);
  }

  cue(id: string) {
    return this.transaction(() => {
      const row = this.get(id);
      if (row.cued_at && ["awaiting_cue", "countdown", "revealed"].includes(row.status)) return this.publicSession(id);
      if (row.status !== "awaiting_cue") throw new ActionError("Wait for Bobby's verdict before asking why.");
      if (row.expires_at !== null && row.expires_at <= Date.now()) return this.expire(id);
      this.db.prepare("UPDATE sessions SET cued_at = ?, updated_at = ? WHERE id = ?").run(Date.now(), Date.now(), id);
      this.minute(id, "cued", "You asked why. The winning dad has been given the floor.");
      this.enqueue(`cue-${id}`, "council/punchline.cued", id);
      return this.publicSession(id);
    });
  }

  beginCountdown(id: string, durationMs: number) {
    const row = this.get(id);
    if (row.status === "awaiting_cue" && row.cued_at !== null) {
      this.db.prepare("UPDATE sessions SET status = 'countdown', reveal_at = ?, updated_at = ? WHERE id = ?")
        .run(Date.now() + durationMs, Date.now(), id);
      this.minute(id, "countdown", "The winner is taking a three-second dramatic pause.");
    }
    return this.get(id);
  }

  reveal(id: string) {
    const row = this.get(id);
    if (row.status === "countdown" && row.reveal_at !== null && row.reveal_at <= Date.now()) {
      this.db.prepare("UPDATE sessions SET status = 'revealed', updated_at = ? WHERE id = ? AND status = 'countdown'").run(Date.now(), id);
      this.minute(id, "revealed", "The punchline has been delivered. Bobby is awaiting your judgment.");
    }
    return this.publicSession(id);
  }

  cancel(id: string) {
    return this.transaction(() => {
      const row = this.get(id);
      if (row.status === "cancelled") return this.publicSession(id);
      if (terminal.has(row.status)) throw new ActionError("This meeting has already ended. Convene a new council.");
      this.db.prepare("UPDATE sessions SET status = 'cancelled', updated_at = ? WHERE id = ?").run(Date.now(), id);
      this.minute(id, "cancelled", "You adjourned the meeting. The punchline will remain classified.");
      this.enqueue(`cancel-${id}`, "council/session.cancelled", id);
      return this.publicSession(id);
    });
  }

  private expireRow(id: string): void {
    this.db.prepare("UPDATE sessions SET status = 'expired', updated_at = ? WHERE id = ? AND status = 'awaiting_cue' AND cued_at IS NULL")
      .run(Date.now(), id);
    if (this.get(id).status === "expired") this.minute(id, "expired", "Nobody asked why. The dads went home.");
  }

  expire(id: string) { this.expireRow(id); return this.publicSession(id); }

  fail(id: string, message: string) {
    this.db.prepare("UPDATE sessions SET status = 'failed', error = ?, updated_at = ? WHERE id = ? AND status NOT IN ('revealed', 'cancelled', 'expired')")
      .run(message, Date.now(), id);
    if (this.get(id).status === "failed") this.minute(id, "failed", "The meeting hit a problem. Convene a new council to try again.");
  }

  failCurrentRevision(id: string, revision: number, message: string) {
    if (Number(this.metadata(id).revision) !== revision) return;
    this.fail(id, message);
  }

  retry(id: string) {
    return this.transaction(() => {
      const row = this.get(id);
      if (!["queued", "failed"].includes(row.status)) throw new ActionError("This meeting is already progressing. Wait for Bobby's verdict.");
      const meta = this.metadata(id);
      const retries = Number(meta.retries ?? 0) + 1;
      if (retries > 3) throw new ActionError("This meeting could not recover. Convene another council.");
      const revision = Number(meta.revision ?? 1) + 1;
      this.db.prepare("UPDATE sessions SET status = 'queued', winner = NULL, verdict = NULL, error = NULL, expires_at = NULL, cued_at = NULL, reveal_at = NULL, updated_at = ? WHERE id = ?").run(Date.now(), id);
      this.setMetadata(id, "revision", revision);
      this.setMetadata(id, "retries", retries);
      this.minute(id, `retry-${revision}`, "The saved meeting was resumed with a fresh workflow request.");
      this.enqueue(`request-${id}-${revision}`, "council/session.requested", id, { userId: meta.userId, tier: meta.tier, revision });
      return this.publicSession(id);
    });
  }

  rate(id: string, rating: number) {
    if (![1, 3, 5].includes(rating)) throw new ActionError("Choose one of the three reactions.", 400);
    const row = this.get(id);
    if (row.status !== "revealed") throw new ActionError("Hear the punchline before rating Bobby's choice.");
    if (row.rating !== null) {
      if (row.rating !== rating) throw new ActionError("Your first reaction is final; Bobby already filed it.");
      return this.publicSession(id);
    }
    this.db.prepare("UPDATE sessions SET rating = ?, updated_at = ? WHERE id = ?").run(rating, Date.now(), id);
    this.minute(id, "rated", "Your reaction is saved. Bobby's judging experiment will receive the score.");
    this.enqueue(`rating-${id}`, "council/verdict.rated", id, { rating });
    return this.publicSession(id);
  }

  publicSession(id: string) {
    let row = this.get(id);
    if (row.status === "awaiting_cue" && row.cued_at === null && row.expires_at !== null && row.expires_at <= Date.now()) {
      this.expireRow(id);
      row = this.get(id);
    }
    const released = row.status === "revealed";
    const candidates = this.candidates(id).map(joke => ({
      dadId: joke.dadId, setup: joke.setup,
      ...(released ? { punchline: joke.punchline } : {}),
    }));
    const selected = candidates.find(joke => joke.dadId === row.winner);
    return {
      id: row.id, topic: row.topic, status: row.status, mode: "scripted" as const,
      winner: row.winner, verdict: row.verdict, candidates,
      setup: row.winner ? selected?.setup ?? null : null,
      punchline: released ? selected?.punchline ?? null : null,
      cuedAt: row.cued_at, revealAt: row.reveal_at, expiresAt: row.expires_at,
      createdAt: row.created_at, updatedAt: row.updated_at, rating: row.rating, error: row.error,
      workflow: this.metadata(id),
      minutes: this.db.prepare("SELECT key, text, created_at AS createdAt FROM minutes WHERE request_id = ? ORDER BY created_at, rowid").all(id),
    };
  }

  readSession(id: string) {
    // Inspect the public state and outbox from the same loaded meeting snapshot.
    return { session: this.publicSession(id), hasPendingEvents: this.pendingEvents(id).length > 0 };
  }

  pendingEvents(requestId?: string): OutboxRow[] {
    return this.db.prepare("SELECT id, name, payload FROM outbox WHERE delivered_at IS NULL AND (? IS NULL OR json_extract(payload, '$.requestId') = ?) ORDER BY rowid LIMIT 25").all(requestId ?? null, requestId ?? null) as OutboxRow[];
  }

  acknowledgeEvent(id: string, _requestId?: string) { this.db.prepare("UPDATE outbox SET delivered_at = ? WHERE id = ?").run(Date.now(), id); }

  metadata(id: string): Record<string, unknown> {
    return Object.fromEntries((this.db.prepare("SELECT key, value FROM metadata WHERE request_id = ?").all(id) as { key: string; value: string }[]).map(row => [row.key, JSON.parse(row.value)]));
  }

  setMetadata(id: string, key: string, value: unknown) {
    this.get(id);
    this.db.prepare("INSERT INTO metadata(request_id, key, value) VALUES (?, ?, ?) ON CONFLICT(request_id, key) DO UPDATE SET value = excluded.value").run(id, key, JSON.stringify(value));
    this.db.prepare("UPDATE sessions SET updated_at = ? WHERE id = ?").run(Date.now(), id);
  }

  revise(id: string, topic: string) {
    return this.transaction(() => {
      if (this.get(id).status !== "queued") throw new ActionError("The dads already started. Bring that topic to the next meeting.");
      const meta = this.metadata(id);
      const revision = Number(meta.revision ?? 1) + 1;
      if (revision > 5) throw new ActionError("Five revisions is enough bureaucracy for one meeting.", 429);
      this.db.prepare("UPDATE sessions SET topic = ?, updated_at = ? WHERE id = ?").run(topic, Date.now(), id);
      this.setMetadata(id, "revision", revision);
      this.minute(id, `revision-${revision}`, `Agenda revised to ${topic}. The quiet-period clock restarts.`);
      this.enqueue(`request-${id}-${revision}`, "council/session.requested", id, { userId: meta.userId, tier: meta.tier, revision });
      return this.publicSession(id);
    });
  }

  archive(id: string, entries: { key: string; text: string }[]) {
    for (const entry of entries) this.minute(id, entry.key, entry.text);
    this.setMetadata(id, "archivedEvents", Number(this.metadata(id).archivedEvents ?? 0) + entries.filter(entry => !this.db.prepare("SELECT 1 FROM metadata WHERE request_id = ? AND key = ?").get(id, `audit-${entry.key}`)).length);
    for (const entry of entries) this.setMetadata(id, `audit-${entry.key}`, true);
    this.minute(id, "batched-audit", "The clerk filed meeting activity in a batched write.");
    return entries.length;
  }

  snapshot(id: string): Snapshot {
    return {
      sessions: this.db.prepare("SELECT * FROM sessions WHERE id = ?").all(id) as Snapshot[string],
      candidates: this.db.prepare("SELECT * FROM candidates WHERE request_id = ?").all(id) as Snapshot[string],
      minutes: this.db.prepare("SELECT * FROM minutes WHERE request_id = ? ORDER BY rowid").all(id) as Snapshot[string],
      metadata: this.db.prepare("SELECT * FROM metadata WHERE request_id = ?").all(id) as Snapshot[string],
      outbox: this.db.prepare("SELECT * FROM outbox WHERE json_extract(payload, '$.requestId') = ?").all(id) as Snapshot[string],
    };
  }

  restore(snapshot: Snapshot) {
    const allowed = ["sessions", "candidates", "minutes", "metadata", "outbox"];
    for (const table of allowed) {
      const columns = (this.db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map(column => column.name);
      for (const row of snapshot[table] ?? []) {
        this.db.prepare(`INSERT INTO ${table} (${columns.join(",")}) VALUES (${columns.map(() => "?").join(",")})`).run(...columns.map(key => row[key] ?? null));
      }
    }
  }
  close() { this.db.close(); }
}
