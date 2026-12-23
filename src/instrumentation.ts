export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.VERCEL ||
    process.env.BLOB_READ_WRITE_TOKEN
  )
    return;
  const { store } = await import("./runtime");
  const { deliverOutbox } = await import("./outbox");
  let running = false;
  const interval = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const pending = await store.pendingEvents();
      for (const id of new Set(
        pending.map(
          (event) =>
            (JSON.parse(event.payload) as { requestId: string }).requestId,
        ),
      ))
        await deliverOutbox(id);
    } catch (error) {
      console.error("Outbox retry failed:", error);
    } finally {
      running = false;
    }
  }, 1000);
  interval.unref();
}
