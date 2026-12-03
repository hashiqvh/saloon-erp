ALTER TABLE "Service" ADD COLUMN "durationMinutes" INTEGER NOT NULL DEFAULT 60 CHECK ("durationMinutes" BETWEEN 5 AND 480);
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE "Appointment" (
 "id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL, "branchId" TEXT NOT NULL,
 "customerId" TEXT NOT NULL, "employeeId" TEXT NOT NULL, "serviceId" TEXT NOT NULL,
 "startsAt" TIMESTAMP(3) NOT NULL, "endsAt" TIMESTAMP(3) NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'booked' CHECK ("status" IN ('booked','arrived','in_service','completed','cancelled','no_show')),
 "serviceName" TEXT NOT NULL, "price" DECIMAL(14,2) NOT NULL CHECK ("price" >= 0),
 "notes" TEXT NOT NULL DEFAULT '', "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("tenantId","id"), CHECK ("endsAt" > "startsAt"),
 FOREIGN KEY ("tenantId","branchId") REFERENCES "Branch"("tenantId","id"),
 FOREIGN KEY ("tenantId","customerId") REFERENCES "Customer"("tenantId","id"),
 FOREIGN KEY ("tenantId","employeeId") REFERENCES "Employee"("tenantId","id"),
 FOREIGN KEY ("tenantId","serviceId") REFERENCES "Service"("tenantId","id"),
 CONSTRAINT stylist_no_overlap EXCLUDE USING gist (
  "tenantId" WITH =, "employeeId" WITH =, tsrange("startsAt","endsAt",'[)') WITH &&
 ) WHERE ("status" NOT IN ('cancelled','no_show'))
);
CREATE INDEX "Appointment_tenantId_branchId_startsAt_idx" ON "Appointment"("tenantId","branchId","startsAt");
ALTER TABLE "Appointment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Appointment" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Appointment"
 USING ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false')
 WITH CHECK ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false');
