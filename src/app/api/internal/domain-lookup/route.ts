import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { scoped } from "@/lib/db";
import {
  isVerifiedDomain,
  normalizeDomain,
  websitePublished,
} from "@/lib/website-domains";

/** Internal, authenticated, public-only routing projection. */
export async function GET(req: NextRequest) {
  const expected = process.env.INTERNAL_SECRET;
  const provided = req.headers.get("x-internal-secret") ?? "";
  if (
    !expected ||
    Buffer.byteLength(provided) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  let domain: string;
  try {
    domain = normalizeDomain(req.nextUrl.searchParams.get("domain") ?? "");
  } catch {
    return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
  }
  const tenant = await scoped("", "", true, (tx) =>
    tx.tenant.findUnique({
      where: { customDomain: domain },
      select: { slug: true, status: true, workflowSettings: true },
    }),
  );
  const slug =
    tenant?.status === "active" &&
    isVerifiedDomain(domain, tenant.workflowSettings) &&
    websitePublished(tenant.workflowSettings)
      ? tenant.slug
      : null;
  return NextResponse.json(
    { slug },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
