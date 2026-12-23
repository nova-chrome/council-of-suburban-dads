import assert from "node:assert/strict";
import { test } from "node:test";
import { createStore } from "../src/persistence";
import type { Snapshot } from "../src/store";

test("a normal cloud progress read uses one Blob GET and no writes; pending actions and expiry remain durable", async () => {
  const originalFetch = globalThis.fetch;
  const previousToken = process.env.BLOB_READ_WRITE_TOKEN;
  const previousVercel = process.env.VERCEL;
  let snapshot: Snapshot | undefined;
  let reads = 0;
  let writes = 0;
  process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_teststore_test";
  process.env.VERCEL = "1";
  globalThis.fetch = async (input, options) => {
    const url = String(input);
    if (url.startsWith("https://teststore.private.blob.vercel-storage.com/")) {
      reads++;
      return snapshot
        ? Response.json(snapshot, { headers: { etag: '"test-etag"' } })
        : new Response(null, { status: 404 });
    }
    if (url.startsWith("https://vercel.com/api/blob/") && options?.method === "PUT") {
      writes++;
      snapshot = JSON.parse(String(options.body)) as Snapshot;
      return Response.json({});
    }
    throw new Error("Unexpected network request in offline Blob test.");
  };
  try {
    const store = createStore();
    const id = "cloud-read-test";
    await store.create(id, "lawnmowers");
    reads = 0; writes = 0;
    const pending = await store.readSession(id);
    assert.equal(pending.hasPendingEvents, true);
    assert.equal(pending.session.status, "queued");
    assert.equal(reads, 1);
    assert.equal(writes, 0);
    const [event] = await store.pendingEvents(id);
    await store.acknowledgeEvent(event.id, id);

    reads = 0; writes = 0;
    assert.equal((await store.readSession(id)).hasPendingEvents, false);
    assert.equal(reads, 1, "ordinary polling must read exactly one snapshot");
    assert.equal(writes, 0, "ordinary polling must not rewrite an unchanged meeting");

    snapshot!.sessions[0].status = "awaiting_cue";
    snapshot!.sessions[0].expires_at = Date.now() - 1000;
    reads = 0; writes = 0;
    assert.equal((await store.readSession(id)).session.status, "expired");
    assert.equal(reads, 1);
    assert.equal(writes, 1, "expiry discovered during a read must still be persisted");
    assert.equal(snapshot!.sessions[0].status, "expired");
  } finally {
    globalThis.fetch = originalFetch;
    if (previousToken === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = previousToken;
    if (previousVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previousVercel;
  }
});
