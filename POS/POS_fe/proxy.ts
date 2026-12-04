// proxy.ts runs before every page. It only does a quick check: no sign-in
// cookie at all → go to the sign-in page (/login). It does NOT decide who
// may see what; the pages, Server Actions and the CSV route check the
// session for real (lib/auth.ts). This mainly keeps signed-out visitors
// away from pages that have no data of their own (like the stub pages).
import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "pos_session"; // same name as in lib/auth.ts

export function proxy(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Every path except the sign-in page, Next.js internals, and files with a
  // dot in the name (logo.jpg, icon.jpg, fonts…)
  matcher: ["/((?!login|_next/|.*\\.).*)"],
};
