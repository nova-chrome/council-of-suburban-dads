import { CouncilStore, type Snapshot } from "./store";

type Method = Exclude<keyof CouncilStore, "db" | "close" | "snapshot" | "restore" | "recoverLocalEngine">;
export type AsyncCouncilStore = {
  [K in Method]: CouncilStore[K] extends (...args: infer A) => infer R
    ? (...args: A) => Promise<Awaited<R>> : never;
};
const reads = new Set(["get", "active", "candidates", "pendingEvents", "metadata"]);

// One private object per meeting; ETags serialize concurrent dad submissions across instances.
export function createStore(): AsyncCouncilStore {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (process.env.VERCEL && !token) throw new Error("Connect a private Blob store before deploying the council.");
  const local = token ? null : new CouncilStore(process.env.COUNCIL_DB_PATH ?? ".data/council.sqlite");
  if (local && process.env.COUNCIL_DEV_ENGINE_ID) local.recoverLocalEngine(process.env.COUNCIL_DEV_ENGINE_ID);
  const origin = token ? `https://${token.split("_")[3].toLowerCase()}.private.blob.vercel-storage.com` : "";
  return new Proxy({} as AsyncCouncilStore, {
    get(_target, property: Method) {
      return async (...args: unknown[]) => {
        if (local) return Reflect.apply(local[property], local, args);
        const id = String(property === "acknowledgeEvent" ? args[1] : args[0]);
        if (!/^[a-zA-Z0-9-]{8,80}$/.test(id)) throw new Error("Invalid meeting storage key.");
        const pathname = `council/meetings/${id}.json`;
        for (let attempt = 0; attempt < 10; attempt++) {
          const response = await fetch(`${origin}/${pathname}?cache=0`, {
            headers: { authorization: `Bearer ${token}`, "accept-encoding": "identity" }, signal: AbortSignal.timeout(10_000),
          });
          if (!response.ok && response.status !== 404) throw new Error(`Meeting read failed (${response.status}).`);
          const memory = new CouncilStore(":memory:");
          try {
            if (response.ok) memory.restore(await response.json() as Snapshot);
            const before = property === "publicSession" || property === "readSession" ? JSON.stringify(memory.snapshot(id)) : undefined;
            const result = Reflect.apply(memory[property], memory, args);
            if (reads.has(property)) return result;
            if (before !== undefined && before === JSON.stringify(memory.snapshot(id))) return result;
            const headers: Record<string, string> = {
              authorization: `Bearer ${token}`, "x-api-version": "13",
              "x-vercel-blob-access": "private", "x-content-type": "application/json",
              "x-add-random-suffix": "0", "x-allow-overwrite": response.ok ? "1" : "0",
              "x-cache-control-max-age": "60",
            };
            const etag = response.headers.get("etag");
            if (response.ok) {
              if (!etag) throw new Error("The meeting record has no concurrency token.");
              headers["x-if-match"] = etag;
            }
            const write = await fetch(`https://vercel.com/api/blob/?${new URLSearchParams({ pathname })}`, {
              method: "PUT", headers, body: JSON.stringify(memory.snapshot(id)),
              signal: AbortSignal.timeout(10_000),
            });
            if (write.ok) return result;
            const problem = await write.json() as { error?: { code?: string } };
            if (write.status !== 412 && !["precondition_failed", "blob_already_exists"].includes(problem.error?.code ?? "")) {
              throw new Error(`Meeting write failed (${write.status}, ${problem.error?.code ?? "unknown"}).`);
            }
          } finally { memory.close(); }
          await new Promise(resolve => setTimeout(resolve, 25 * (attempt + 1)));
        }
        throw new Error("This meeting is busy. Please retry your action.");
      };
    },
  });
}
