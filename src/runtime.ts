import { Inngest } from "inngest";
import { scoreMiddleware } from "inngest/experimental";
import { createStore } from "./persistence.js";

export const store = createStore();
const devUrl = process.env.INNGEST_DEV?.startsWith("http")
  ? process.env.INNGEST_DEV : process.env.INNGEST_DEVSERVER_URL;
export const inngest = new Inngest({
  id: "alley-council", name: "Council of Suburban Dads", middleware: [scoreMiddleware()],
  ...(process.env.INNGEST_DEV && devUrl ? { baseUrl: devUrl } : {}),
});
