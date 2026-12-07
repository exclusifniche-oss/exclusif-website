import type { DemoResponse } from "@/lib/server/demo/demo-api";

type DemoApi = (
  method: string,
  path: string,
  query?: Record<string, unknown>,
  body?: Record<string, unknown>,
) => DemoResponse | null;

/**
 * The demo transport, when instrumentation.ts installed one (server only,
 * HAWILI_DEMO_CATALOG=1). Read through globalThis so this module — which the
 * API client imports — never pulls the demo data into a browser bundle.
 */
export const demoTransport = (): DemoApi | undefined =>
  typeof window === "undefined"
    ? (globalThis as { __hawiliDemoApi?: DemoApi }).__hawiliDemoApi
    : undefined;
