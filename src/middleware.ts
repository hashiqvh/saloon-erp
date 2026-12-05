import { NextRequest, NextResponse } from "next/server";

/**
 * Custom-domain middleware for WaitHere tenant websites.
 *
 * When a request arrives on a hostname that is NOT the platform's own host
 * (e.g. `mysalon.com`), we look it up in Supabase/Postgres via the
 * `/api/internal/domain-lookup` route and rewrite the request to
 * `/[tenantSlug]` so the public salon website is served.
 *
 * Platform hostnames (localhost, *.vercel.app, your production domain)
 * are passed through unchanged so the ERP dashboard continues to work.
 */

const PLATFORM_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  // Add your Vercel project domain here if you have one, e.g.:
  // "saloon-erp.vercel.app",
]);

function isPlatformHost(hostname: string): boolean {
  if (PLATFORM_HOSTS.has(hostname)) return true;
  // *.vercel.app — deployment preview URLs
  if (hostname.endsWith(".vercel.app")) return true;
  return false;
}

export async function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();
  const hostname = req.headers.get("host")?.split(":")[0] ?? "";

  // Pass through for all platform-owned hostnames
  if (isPlatformHost(hostname)) return NextResponse.next();

  // Skip API routes, _next assets etc. — only intercept page requests
  const { pathname } = url;
  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/t/")
  ) {
    return NextResponse.next();
  }

  // --- Look up which tenant owns this custom domain -----------------------
  // We call our own internal API so we don't need a DB client in Edge runtime.
  const lookupUrl = new URL("/api/internal/domain-lookup", req.url);
  lookupUrl.searchParams.set("domain", hostname);

  let tenantSlug: string | null = null;
  try {
    const res = await fetch(lookupUrl.toString(), {
      headers: { "x-internal-secret": process.env.INTERNAL_SECRET ?? "" },
    });
    if (res.ok) {
      const json = await res.json();
      tenantSlug = json.slug ?? null;
    }
  } catch {
    // DB unavailable — fall through to 404
  }

  if (!tenantSlug) {
    // No tenant found for this domain — return 404 page
    url.pathname = "/not-found";
    return NextResponse.rewrite(url);
  }

  // Rewrite "/" → "/[tenantSlug]", preserve sub-paths
  url.pathname = `/${tenantSlug}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  /**
   * Run middleware on all page routes except Next.js internals.
   * API routes inside /api/internal/ need to be reachable so we skip them.
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/).*)",
  ],
};
