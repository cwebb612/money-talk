export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkStartupConfig } = await import("./lib/startupChecks");
    checkStartupConfig();
  }
}
