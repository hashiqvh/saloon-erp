import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { withPublicSalon } from "@/lib/public-website";
import { SalonWebsite } from "@/components/salon-website";

export const revalidate = 30; // ISR: revalidate every 30s

const getSalonData = cache(async (slug: string) => {
  return withPublicSalon(slug, async (tx, { tenant, settings }) => {
    const [branches, services, hours] = await Promise.all([
      tx.branch.findMany({
        where: { tenantId: tenant.id, active: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          address: true,
          phone: true,
          minWaitMinutes: true,
        },
      }),
      tx.service.findMany({
        where: { tenantId: tenant.id, active: true, publicVisible: true },
        orderBy: [{ category: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          arabicName: true,
          category: true,
          durationMinutes: true,
          serviceFee: true,
        },
      }),
      tx.salonHours.findMany({
        where: { tenantId: tenant.id },
      }),
    ]);

    return {
      tenant,
      settings,
      branches,
      services: services.map((s) => ({
        ...s,
        serviceFee: s.serviceFee.toFixed(2),
      })),
      hours,
    };
  });
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}): Promise<Metadata> {
  const { tenantSlug } = await params;
  const data = await getSalonData(tenantSlug);
  if (!data) return { title: "Not found" };
  return {
    title: `${data.tenant.name} — Salon & studio`,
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

  // Map safely handles category names such as "__proto__"; fromEntries
  // creates a plain object that React can serialize across the client boundary.
  const categories = new Map<string, typeof services>();
  for (const service of services) {
    const category = service.category || "Services";
    const group = categories.get(category) ?? [];
    group.push(service);
    categories.set(category, group);
  }
  const byCategory = Object.fromEntries(categories);

  // Hours per branch
  const hoursByBranch = Object.fromEntries(hours.map((h) => [h.branchId, h]));

  return (
    <SalonWebsite
      settings={data.settings}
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
