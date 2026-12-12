import { NextResponse, type NextRequest } from "next/server";
import { canonicalRedirect } from "@/lib/canonical-host";

export function middleware(request: NextRequest) {
  const destination = canonicalRedirect(
    request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
    request.nextUrl.pathname + request.nextUrl.search,
  );
  return destination
    ? NextResponse.redirect(destination, 301)
    : NextResponse.next();
}

export const config = {
  // Not Next's own build assets: those are only asked for mid-navigation.
  matcher: ["/((?!_next/static|_next/image).*)"],
};
