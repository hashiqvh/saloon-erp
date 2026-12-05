import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { SalonWebsite } from "@/components/salon-website";

export const revalidate = 30; // ISR: revalidate every 30s

async function getSalonData(slug: string) {
  const tenant = await db.tenant.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      arabicName: true,
      email: true,
      phone: true,
      address: true,
      color: true,
      footer: true,
      whatsapp: true,
      customDomain: true,
    },
  });
  if (!tenant) return null;

  const [branches, services, hours] = await Promise.all([
    db.branch.findMany({
      where: { tenantId: tenant.id, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, address: true, phone: true, minWaitMinutes: true },
    }),
    db.service.findMany({
      where: { tenantId: tenant.id, active: true, publicVisible: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
      select: { id: true, name: true, arabicName: true, category: true, durationMinutes: true, serviceFee: true },
    }),
    db.salonHours.findMany({
      where: { tenantId: tenant.id },
    }),
  ]);

  return { tenant, branches, services, hours };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}): Promise<Metadata> {
  const { tenantSlug } = await params;
  const data = await getSalonData(tenantSlug);
  if (!data) return { title: "Not found" };
  return {
    title: `${data.tenant.name} — Walk-in Queue`,
    description: `Check live queue status and services at ${data.tenant.name}. ${data.tenant.address}`,
  };
}

export default async function SalonPublicPage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  const data = await getSalonData(tenantSlug);
  if (!data) notFound();

  const { tenant, branches, services, hours } = data;

  // Group services by category
  const byCategory = services.reduce<
    Record<string, typeof services>
  >((acc, s) => {
    const cat = s.category || "Services";
    acc[cat] = [...(acc[cat] ?? []), s];
    return acc;
  }, {});

  // Hours per branch
  const hoursByBranch = Object.fromEntries(
    hours.map((h) => [h.branchId, h]),
  );

  return (
    <SalonWebsite
      tenant={{
        name: tenant.name,
        arabicName: tenant.arabicName,
        email: tenant.email,
        phone: tenant.phone,
        address: tenant.address,
        color: tenant.color,
        footer: tenant.footer,
        whatsapp: tenant.whatsapp,
        slug: tenantSlug,
      }}
      branches={branches.map((b) => ({
        id: b.id,
        name: b.name,
        address: b.address,
        phone: b.phone,
        minWaitMinutes: (b as { minWaitMinutes?: number }).minWaitMinutes ?? 3,
        hours: hoursByBranch[b.id] ?? null,
      }))}
      servicesByCategory={byCategory}
    />
  );
}
