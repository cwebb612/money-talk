import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifyToken } from "./lib/auth/session";
import { crossSiteRejection } from "./lib/auth/csrf";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const rejection = crossSiteRejection(request.method, request.nextUrl.pathname, request.headers);
    return rejection ? NextResponse.json({ error: rejection.error }, { status: rejection.status }) : NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token || !(await verifyToken(token))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*", "/((?!login|api|_next/static|_next/image|favicon.ico).*)"],
};
