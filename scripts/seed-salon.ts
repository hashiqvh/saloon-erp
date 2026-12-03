import "dotenv/config";
import { db, scoped } from "../src/lib/db";
async function main() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Demo seed disabled in production");
  const user = await db.user.findUniqueOrThrow({
    where: { email: "owner@example.test" },
  });
  const member = await scoped(user.id, "", false, (tx) =>
    tx.membership.findFirstOrThrow({ where: { userId: user.id } }),
  );
  await scoped(user.id, member.tenantId, false, async (tx) => {
    const tenantId = member.tenantId;
    await tx.tenant.update({
      where: { id: tenantId },
      data: {
        name: "Lumière Salon & Spa",
        arabicName: "صالون لوميير",
        color: "#35634e",
      },
    });
    const branch = await tx.branch.findFirstOrThrow({
      where: { tenantId, code: "KARAMA" },
    });
    const stylists = [];
    for (const [i, name, title] of [
      [1, "Sofia Martin", "Senior hair stylist"],
      [2, "Maya Ahmed", "Beauty therapist"],
      [3, "Leila Hassan", "Nail artist"],
    ] as const) {
      stylists.push(
        await tx.employee.upsert({
          where: { tenantId_staffNumber: { tenantId, staffNumber: `ST-${i}` } },
          create: {
            tenantId,
            branchId: branch.id,
            staffNumber: `ST-${i}`,
            name,
            jobTitle: title,
          },
          update: {},
        }),
      );
    }
    const services = [];
    for (const [name, category, price, duration] of [
      ["Signature cut & finish", "Hair", 180, 60],
      ["Balayage & tone", "Hair", 550, 150],
      ["Hydrating facial", "Skin", 250, 60],
      ["Gel manicure", "Nails", 120, 45],
      ["Brow shape & tint", "Brows", 85, 30],
      ["Relaxation massage", "Wellness", 280, 60],
    ] as const) {
      services.push(
        await tx.service.upsert({
          where: { tenantId_name_location: { tenantId, name, location: "" } },
          create: {
            tenantId,
            name,
            category,
            serviceFee: price,
            durationMinutes: duration,
            governmentFee: 0,
            otherFee: 0,
            estimatedCost: 0,
            checklist: [],
          },
          update: {},
        }),
      );
    }
    const clients = [];
    for (const [i, name] of [
      "Emma Wilson",
      "Sara Khalid",
      "Olivia Bennett",
      "Nadia Ali",
      "Chloe Davis",
    ].entries()) {
      const id = `salon-demo-client-${i}`;
      clients.push(
        await tx.customer.upsert({
          where: { id },
          create: {
            id,
            tenantId,
            name,
            kind: "individual",
            phone: `+97150000000${i}`,
          },
          update: {},
        }),
      );
    }
    const day = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dubai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    for (let i = 0; i < clients.length; i++) {
      const service = services[i],
        stylist = stylists[i % 3];
      const startsAt = new Date(
        `${day}T${String(10 + i).padStart(2, "0")}:00:00+04:00`,
      );
      const id = `salon-demo-appointment-${day}-${i}`;
      await tx.appointment.upsert({
        where: { id },
        create: {
          id,
          tenantId,
          branchId: branch.id,
          customerId: clients[i].id,
          employeeId: stylist.id,
          serviceId: service.id,
          serviceName: service.name,
          price: service.serviceFee,
          startsAt,
          endsAt: new Date(
            startsAt.getTime() + service.durationMinutes * 60000,
          ),
          createdBy: user.id,
          status: i === 0 ? "completed" : i === 1 ? "in_service" : "booked",
        },
        update: {},
      });
    }
  });
  console.log(
    "Salon demonstration treatments, team, clients and appointments ready.",
  );
}
main().finally(() => db.$disconnect());
