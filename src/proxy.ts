// Optimistic gate: no session cookie → straight to /login. Real checks (signature, role, branch) run in src/lib/auth.ts.
import { NextResponse, type NextRequest } from "next/server";

const COOKIE = "xp_session";

export function proxy(request: NextRequest) {
  if (request.cookies.has(COOKIE)) return NextResponse.next();
  const url = new URL("/login", request.url);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/", "/admin/:path*", "/panel/:path*", "/invoice/:path*", "/receipts/:path*", "/pay/:path*"],
};
