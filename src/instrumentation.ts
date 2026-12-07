/**
 * Runs once when the Next.js server starts. With HAWILI_DEMO_CATALOG=1 it
 * installs the demo catalogue (src/lib/server/demo) as the API transport for
 * server code and the BFF — see services/api/client.ts and
 * app/api/v1/[...path]/route.ts. Server-only: nothing here reaches the browser.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.HAWILI_DEMO_CATALOG !== "1") return;
  const { demoApiResponse } = await import("@/lib/server/demo/demo-api");
  (globalThis as { __hawiliDemoApi?: typeof demoApiResponse }).__hawiliDemoApi = demoApiResponse;
  console.warn("[demo] HAWILI_DEMO_CATALOG=1 — serving the demo catalogue, not HawiliERP.");
}
