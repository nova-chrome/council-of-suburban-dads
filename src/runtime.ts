import { Inngest } from "inngest";
import { scoreMiddleware } from "inngest/experimental";
import { createStore } from "./persistence.js";

export const store = createStore();
export const inngest = new Inngest({ id: "alley-council", name: "Council of Suburban Dads", middleware: [scoreMiddleware()] });
