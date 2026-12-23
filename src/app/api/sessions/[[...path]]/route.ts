import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { topics } from "../../../../fixtures";
import { deliverOutbox } from "../../../../outbox";
import { store } from "../../../../runtime";
import { ActionError } from "../../../../store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxBodyBytes = 8 * 1024;
type Context = { params: Promise<{ path?: string[] }> };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function topic(value: unknown) {
  if (
    typeof value !== "string" ||
    !topics.includes(value.toLowerCase() as (typeof topics)[number])
  ) {
    throw new ActionError("Choose lawnmowers, grilling, or thermostats.", 400);
  }
  return value.toLowerCase();
}

async function readBody(
  request: NextRequest,
): Promise<Record<string, unknown>> {
  if (Number(request.headers.get("content-length")) > maxBodyBytes)
    throw new ActionError("The request is too large.", 413);
  const reader = request.body?.getReader();
  if (!reader) return {};
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) {
        await reader.cancel();
        throw new ActionError("The request is too large.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!bytes) return {};
  const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new ActionError("Use a JSON object for council actions.", 400);
  return body as Record<string, unknown>;
}

async function handle(request: NextRequest, context: Context) {
  try {
    if (request.method !== "GET") {
      const origin = request.headers.get("origin");
      // Next.js may normalize nextUrl to localhost; the Host header retains the browser's address.
      const host = request.headers.get("host") ?? request.nextUrl.host;
      const protocol =
        request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
        request.nextUrl.protocol.slice(0, -1);
      if (origin && origin !== `${protocol}://${host}`)
        return json(
          { error: "Use the council page to submit an action." },
          403,
        );
    }
    const { path = [] } = await context.params;
    const [id, action] = path;
    if (path.length > 2 || (id && !uuid.test(id)))
      throw new ActionError("Use a valid meeting ID.", 400);

    if (request.method === "GET") {
      if (!id || action) return json({ error: "Meeting not found." }, 404);
      const current = await store.readSession(id);
      if (current.hasPendingEvents) {
        await deliverOutbox(id);
        return json(await store.publicSession(id));
      }
      return json(current.session);
    }

    const body = await readBody(request);
    if (!id) {
      const {
        requestId = randomUUID(),
        topic: agenda = "lawnmowers",
        tier = "regular",
        scenario,
      } = body;
      if (typeof requestId !== "string" || !uuid.test(requestId))
        throw new ActionError("Use a valid meeting ID.", 400);
      if (tier !== "regular" && tier !== "vip")
        throw new ActionError("Choose a regular or VIP seat.", 400);
      const previous = request.cookies.get("council_visitor")?.value;
      const visitor = previous && uuid.test(previous) ? previous : randomUUID();
      await store.create(
        requestId,
        scenario === "invalid-agenda" ? "classified" : topic(agenda),
        { userId: visitor, tier },
      );
      await deliverOutbox(requestId);
      const response = json(await store.publicSession(requestId), 202);
      if (visitor !== previous)
        response.cookies.set("council_visitor", visitor, {
          httpOnly: true,
          sameSite: "lax",
          secure: Boolean(process.env.VERCEL),
          maxAge: 86_400,
          path: "/",
        });
      return response;
    }

    switch (action) {
      case "topic":
        await store.revise(id, topic(body.topic));
        break;
      case "cue":
        await store.cue(id);
        break;
      case "retry":
        await store.retry(id);
        break;
      case "cancel":
        await store.cancel(id);
        break;
      case "rating":
        if (typeof body.rating !== "number")
          throw new ActionError("Choose one of the three reactions.", 400);
        await store.rate(id, body.rating);
        break;
      default:
        return json({ error: "Council action not found." }, 404);
    }
    await deliverOutbox(id);
    return json(await store.publicSession(id));
  } catch (error) {
    if (error instanceof ActionError)
      return json({ error: error.message }, error.status);
    if (error instanceof SyntaxError)
      return json(
        { error: "The request was not valid JSON. Reload and try again." },
        400,
      );
    console.error(error);
    return json(
      {
        error: "The meeting hit a problem. Refresh to retry your saved action.",
      },
      500,
    );
  }
}

export { handle as GET, handle as POST };
