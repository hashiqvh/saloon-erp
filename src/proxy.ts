import { NextRequest, NextResponse } from "next/server";
import { platformHosts } from "@/lib/website-domains";

export async function proxy(req: NextRequest) {
  const hostname = req.nextUrl.hostname.toLowerCase();
  if (platformHosts(process.env).has(hostname)) return NextResponse.next();
  const pathname = req.nextUrl.pathname;
  // Only the public home and its queue endpoint are served on salon domains.
  // Never expose ERP/auth/API routes on tenant-controlled origins.
  if (
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/website/")
  )
    return NextResponse.next();
  const queue = /^\/api\/waithere\/([^/]+)$/.exec(pathname);
  if (pathname !== "/" && !queue)
    return new NextResponse("Not found", { status: 404 });
  const origin = process.env.APP_URL;
  const secret = process.env.INTERNAL_SECRET;
  if (!origin || !secret)
    return new NextResponse("Domain routing is not configured", {
      status: 503,
    });
  let slug: string | null = null;
  try {
    const lookup = new URL("/api/internal/domain-lookup", origin);
    lookup.searchParams.set("domain", hostname);
    const response = await fetch(lookup, {
      headers: { "x-internal-secret": secret },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) slug = (await response.json()).slug;
  } catch {
    return new NextResponse("Domain routing temporarily unavailable", {
      status: 503,
    });
  }
  if (!slug || (queue && decodeURIComponent(queue[1]) !== slug))
    return new NextResponse("Not found", { status: 404 });
  if (queue) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = `/${slug}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
