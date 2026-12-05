export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { initStorage, flushOnShutdown } = await import("./lib/db/sync");
    // Next waits for register() before serving, so no request sees an un-restored database.
    await initStorage();
    if (process.env.NEXT_MANUAL_SIG_HANDLE === "true") flushOnShutdown();
    const { startScheduler } = await import("./instrumentation-node");
    startScheduler();
  }
}
