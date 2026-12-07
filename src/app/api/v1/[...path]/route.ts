import { NextResponse, type NextRequest } from "next/server";
import { proxyToApi } from "@/lib/server/bff/proxy";
import { demoTransport } from "@/lib/server/demo/demo-transport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ path: string[] }> };

/** HAWILI_DEMO_CATALOG=1 only: answer from the demo catalogue (see instrumentation.ts). */
const demoAnswer = async (request: NextRequest, path: string[]) => {
  const demo = demoTransport();
  if (!demo) return null;
  let body: Record<string, unknown> = {};
  if (request.method !== "GET" && request.method !== "HEAD") {
    body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  }
  const query = Object.fromEntries(request.nextUrl.searchParams.entries());
  const answer = demo(request.method, path.join("/"), query, body) ?? {
    status: 404,
    body: { success: false, message: "Not available in the demo catalogue." },
  };
  return NextResponse.json(answer.body, { status: answer.status });
};

const handle = async (request: NextRequest, { params }: RouteContext) => {
  const path = (await params).path ?? [];
  return (await demoAnswer(request, path)) ?? proxyToApi(request, path);
};

export const GET = handle;
export const HEAD = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
