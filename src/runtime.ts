import { Inngest } from "inngest";
import { scoreMiddleware } from "inngest/experimental";
import { createStore, type AsyncCouncilStore } from "./persistence";

// Keep SQLite unopened during builds and share the store across development reloads.
const runtime = globalThis as typeof globalThis & { councilStore?: AsyncCouncilStore };
export const store = new Proxy({} as AsyncCouncilStore, {
  get(_target, property: keyof AsyncCouncilStore) {
    return (...args: unknown[]) => {
      runtime.councilStore ??= createStore();
      return Reflect.apply(runtime.councilStore[property], runtime.councilStore, args);
    };
  },
});
const devUrl = process.env.INNGEST_DEV?.startsWith("http")
  ? process.env.INNGEST_DEV : process.env.INNGEST_DEVSERVER_URL;
export const inngest = new Inngest({
  id: "alley-council", name: "Council of Suburban Dads", middleware: [scoreMiddleware()],
  ...(process.env.INNGEST_DEV && devUrl ? { baseUrl: devUrl } : {}),
});
