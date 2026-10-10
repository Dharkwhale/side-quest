import { NextResponse, type NextRequest } from "next/server";
import { MOCK_ROLE_COOKIE, resolveRole } from "@/lib/auth/role";

/**
 * First layer of admin protection: anyone who isn't an admin is sent to
 * Discover before /admin renders. The admin layout checks again
 * (requireAdmin), so the proxy is never the only guard.
 */
export function proxy(request: NextRequest) {
  // TODO: replace with the real session role check.
  const role = resolveRole(request.cookies.get(MOCK_ROLE_COOKIE)?.value);
  if (role !== "admin") {
    return NextResponse.redirect(new URL("/discover", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
