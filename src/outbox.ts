import { inngest, store } from "./runtime";

let deliveryError: string | null = null;
const deliveries = new Map<string, Promise<void>>();

export function workflowError() {
  return deliveryError;
}

export async function deliverOutbox(id: string) {
  const existing = deliveries.get(id);
  if (existing) return existing;
  const delivery = (async () => {
    try {
      for (const event of await store.pendingEvents(id)) {
        await inngest.send({
          id: event.id,
          name: event.name,
          data: JSON.parse(event.payload),
        });
        await store.acknowledgeEvent(event.id, id);
      }
      deliveryError = null;
    } catch (error) {
      console.error(
        "Event delivery failed:",
        error instanceof Error ? error.message : "unknown error",
      );
      deliveryError =
        "Inngest is temporarily unreachable. This action is saved; refresh to retry delivery.";
    }
  })();
  deliveries.set(id, delivery);
  try {
    await delivery;
  } finally {
    deliveries.delete(id);
  }
}
