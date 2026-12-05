import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * GET /api/internal/domain-lookup?domain=mysalon.com
 *
 * Returns { slug } when the domain matches a tenant's customDomain.
 * Protected by a shared secret so it's not publicly enumerable.
 */
export async function GET(req: NextRequest) {
  // Guard with internal secret
  const secret = req.headers.get("x-internal-secret");
  if (
    process.env.INTERNAL_SECRET &&
    secret !== process.env.INTERNAL_SECRET
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const domain = req.nextUrl.searchParams.get("domain");
  if (!domain) {
    return NextResponse.json({ error: "Missing domain" }, { status: 400 });
  }

  const tenant = await db.tenant.findUnique({
    where: { customDomain: domain },
    select: { slug: true },
  });

  if (!tenant) {
    return NextResponse.json({ slug: null });
  }
  return NextResponse.json({ slug: tenant.slug });
}
