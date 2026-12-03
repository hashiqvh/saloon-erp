"use server";
import { z } from "zod";
import { tenantAccess } from "@/lib/auth";
import { availableSlots } from "@/lib/slots";
export async function findSlots(input: {
  tenantId: string;
  branchId: string;
  serviceId: string;
  day: string;
  employeeId?: string;
}) {
  try {
    const p = z
      .object({
        tenantId: z.string().min(1),
        branchId: z.string().min(1),
        serviceId: z.string().min(1),
        day: z.string(),
        employeeId: z.string().optional(),
      })
      .parse(input);
    const slots = await tenantAccess(
      p.tenantId,
      "appointments.manage",
      false,
      (tx, ctx) =>
        availableSlots(tx, ctx, p.branchId, p.serviceId, p.day, p.employeeId),
    );
    return { slots };
  } catch {
    return {
      error: "Slots could not be loaded. Check the branch, service and date.",
      slots: [],
    };
  }
}
