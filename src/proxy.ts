import { NextResponse, type NextRequest } from "next/server";

// Kept in sync with SESSION_COOKIE in lib/auth.ts (proxy can't import node:sqlite code).
const SESSION_COOKIE = "pluto_session";

/**
 * Sends visitors without a session to the sign-in page. This only checks that a
 * cookie exists; the API validates it on every request and answers 401 otherwise.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/inicio", "/gastos", "/orcamento", "/metas", "/contas"],
};
