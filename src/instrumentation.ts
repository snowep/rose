export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { orchestrationEngine } = await import("@/domains/council/orchestration");
      const resumed = await orchestrationEngine.startupRecovery();
      // eslint-disable-next-line no-console
      console.log(`[Startup] Recovery completed, resumed ${resumed.length} discussions`);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("[Startup] Recovery failed:", error);
    }
  }
}
