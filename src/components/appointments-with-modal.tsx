"use client";
import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { NewAppointmentDialog } from "./new-appointment-dialog";

interface Service {
  id: string;
  name: string;
  arabicName: string;
  category: string;
  durationMinutes: number;
  serviceFee: string;
}

interface Employee {
  id: string;
  name: string;
}

interface Branch {
  id: string;
  name: string;
}

interface AppointmentsWithModalProps {
  tenantId: string;
  tenantSlug: string;
  branches: Branch[];
  services: Service[];
  employees: Employee[];
  defaultBranchId?: string;
}

export function AppointmentsWithModal({
  tenantId,
  tenantSlug,
  branches,
  services,
  employees,
  defaultBranchId,
}: AppointmentsWithModalProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    // Check if ?new=1 or ?action=new is in the URL
    const newParam = searchParams.get("new");
    const actionParam = searchParams.get("action");
    if (newParam === "1" || actionParam === "new") {
      setShowModal(true);
    }
  }, [searchParams]);

  const handleClose = () => {
    setShowModal(false);
    // Remove the ?new=1 or ?action=new from URL
    const params = new URLSearchParams(searchParams);
    params.delete("new");
    params.delete("action");
    router.push(`${window.location.pathname}?${params.toString()}`);
  };

  const handleSuccess = () => {
    // Refresh the page to show the new appointment
    router.refresh();
  };

  if (!showModal) return null;

  return (
    <NewAppointmentDialog
      tenantId={tenantId}
      tenantSlug={tenantSlug}
      branches={branches}
      services={services}
      employees={employees}
      defaultBranchId={defaultBranchId}
      onClose={handleClose}
      onSuccess={handleSuccess}
    />
  );
}
