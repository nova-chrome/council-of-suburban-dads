import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import express from "express";
import { serve } from "inngest/express";
import { functions } from "./functions.js";
import { topics } from "./fixtures.js";
import { inngest, store } from "./runtime.js";
import { ActionError } from "./store.js";

const app = express();
app.disable("x-powered-by");
app.use("/api/inngest", express.json({ limit: "1mb" }), serve({ client: inngest, functions }));
app.use(express.json({ limit: "8kb" }));
app.use("/api", (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
app.use("/api", (req, res, next) => {
  if (req.method !== "GET" && req.headers.origin && req.headers.origin !== `${req.protocol}://${req.get("host")}`) {
    res.status(403).json({ error: "Use the council page to submit an action." }); return;
  }
  next();
});
app.set("trust proxy", 1);

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let deliveryError: string | null = null;
const deliveries = new Map<string, Promise<void>>();
async function deliverOutbox(id: string) {
  const existing = deliveries.get(id);
  if (existing) return existing;
  const delivery = (async () => {
    try {
      for (const event of await store.pendingEvents(id)) {
        await inngest.send({ id: event.id, name: event.name, data: JSON.parse(event.payload) });
        await store.acknowledgeEvent(event.id, id);
      }
      deliveryError = null;
    } catch (error) {
      console.error("Event delivery failed:", error instanceof Error ? error.message : "unknown error");
      deliveryError = "Inngest is temporarily unreachable. This action is saved; refresh to retry delivery.";
    }
  })();
  deliveries.set(id, delivery);
  try { await delivery; } finally { deliveries.delete(id); }
}

function userId(req: express.Request, res: express.Response) {
  const previous = req.headers.cookie?.split(";").map(item => item.trim()).find(item => item.startsWith("council_visitor="))?.slice("council_visitor=".length);
  if (previous && uuid.test(previous)) return previous;
  const id = randomUUID();
  res.cookie("council_visitor", id, { httpOnly: true, sameSite: "lax", secure: Boolean(process.env.VERCEL), maxAge: 86_400_000 });
  return id;
}
function topic(value: unknown) {
  if (typeof value !== "string" || !topics.includes(value.toLowerCase() as typeof topics[number])) throw new ActionError("Choose lawnmowers, grilling, or thermostats.", 400);
  return value.toLowerCase();
}

app.get("/api/health", (_req, res) => res.json({ ok: true, mode: "scripted", storage: process.env.BLOB_READ_WRITE_TOKEN ? "private-blob" : "sqlite", cloud: !process.env.INNGEST_DEV, workflowError: deliveryError, primitives: 12 }));
app.post("/api/sessions", async (req, res) => {
  const { requestId = randomUUID(), topic: agenda = "lawnmowers", tier = "regular", scenario } = req.body ?? {};
  if (typeof requestId !== "string" || !uuid.test(requestId)) throw new ActionError("Use a valid meeting ID.", 400);
  if (!["regular", "vip"].includes(tier)) throw new ActionError("Choose a regular or VIP seat.", 400);
  await store.create(requestId, scenario === "invalid-agenda" ? "classified" : topic(agenda), { userId: userId(req, res), tier });
  await deliverOutbox(requestId);
  res.status(202).json(await store.publicSession(requestId));
});
app.get("/api/sessions/:id", async (req, res) => {
  await store.get(req.params.id);
  await deliverOutbox(req.params.id);
  res.json(await store.publicSession(req.params.id));
});
app.post("/api/sessions/:id/topic", async (req, res) => {
  await store.revise(req.params.id, topic(req.body?.topic));
  await deliverOutbox(req.params.id);
  res.json(await store.publicSession(req.params.id));
});
app.post("/api/sessions/:id/cue", async (req, res) => {
  await store.cue(req.params.id); await deliverOutbox(req.params.id);
  res.json(await store.publicSession(req.params.id));
});
app.post("/api/sessions/:id/retry", async (req, res) => {
  await store.retry(req.params.id); await deliverOutbox(req.params.id);
  res.json(await store.publicSession(req.params.id));
});
app.post("/api/sessions/:id/cancel", async (req, res) => {
  await store.cancel(req.params.id); await deliverOutbox(req.params.id);
  res.json(await store.publicSession(req.params.id));
});
app.post("/api/sessions/:id/rating", async (req, res) => {
  if (typeof req.body?.rating !== "number") throw new ActionError("Choose one of the three reactions.", 400);
  await store.rate(req.params.id, req.body.rating); await deliverOutbox(req.params.id);
  res.json(await store.publicSession(req.params.id));
});

// Bundled files can share a synthetic mtime across deployments. Never validate
// HTML against that timestamp or cache unversioned assets independently of it.
app.use(express.static(resolve("public"), {
  etag: false, lastModified: false, cacheControl: false,
  setHeaders: res => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("CDN-Cache-Control", "no-store");
    res.setHeader("Vercel-CDN-Cache-Control", "no-store");
  },
}));
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof ActionError) { res.status(error.status).json({ error: error.message }); return; }
  if (error instanceof SyntaxError) { res.status(400).json({ error: "The request was not valid JSON. Reload and try again." }); return; }
  console.error(error);
  res.status(500).json({ error: "The meeting hit a problem. Refresh to retry your saved action." });
});

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT) || 3210;
  const server = app.listen(port, "127.0.0.1", () => console.log(`Alley council: http://localhost:${port}`));
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    const interval = setInterval(async () => {
      const pending = await store.pendingEvents();
      for (const id of new Set(pending.map(event => (JSON.parse(event.payload) as { requestId: string }).requestId))) await deliverOutbox(id);
    }, 1000);
    interval.unref();
  }
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => server.close(() => process.exit(0)));
}
export default app;
