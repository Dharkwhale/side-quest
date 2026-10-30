import { NextResponse, type NextRequest } from "next/server";

/**
 * Admin routes are gated in the browser (AdminAuthGate + live /me role) because
 * the JWT lives in localStorage. This proxy only ensures /admin/* is reachable
 * on Vercel; it must not redirect based on the mock role cookie.
 */
export function proxy(request: NextRequest) {
  void request.nextUrl;
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
