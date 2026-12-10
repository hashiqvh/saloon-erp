import { notFound } from "next/navigation";
import { PaddlecraftHome } from "@/components/paddlecraft-home";
import { PaddlecraftAnalytics } from "@/components/paddlecraft-analytics";
import { PaddlecraftLedger } from "@/components/paddlecraft-ledger";
import { PaddlecraftSettings } from "@/components/paddlecraft-settings";
import { PaddlecraftAppointments } from "@/components/paddlecraft-appointments";
import { PaddlecraftBookings } from "@/components/paddlecraft-bookings";
import { PaddlecraftActivity } from "@/components/paddlecraft-activity";

interface Props {
  params: Promise<{ tenantId: string; section: string }>;
  searchParams: Promise<Record<string, string>>;
}

export default async function SectionPage({ params, searchParams }: Props) {
  const { tenantId, section } = await params;
  const sp = await searchParams;

  switch (section) {
    case "paddlecraft-home":
      return <PaddlecraftHome tenantId={tenantId} branchId={sp.branch} />;
    case "paddlecraft-bookings":
      return <PaddlecraftBookings tenantId={tenantId} branchId={sp.branch} />;
    case "paddlecraft-appointments":
      return (
        <PaddlecraftAppointments
          tenantId={tenantId}
          tab={sp.tab ?? "today"}
          branchId={sp.branch}
          search={sp.search}
          statusFilter={sp.status}
          dateFilter={sp.date}
        />
      );
    case "paddlecraft-analytics":
      return <PaddlecraftAnalytics tenantId={tenantId} period={sp.period} />;
    case "paddlecraft-ledger":
      return (
        <PaddlecraftLedger
          tenantId={tenantId}
          period={sp.period}
          category={sp.category}
        />
      );
    case "paddlecraft-settings":
      return <PaddlecraftSettings tenantId={tenantId} />;
    case "paddlecraft-activity":
      return (
        <PaddlecraftActivity
          tenantId={tenantId}
          branchId={sp.branch}
          category={sp.category}
          dateFrom={sp.dateFrom}
          dateTo={sp.dateTo}
          page={sp.page}
        />
      );
    default:
      notFound();
  }
}
