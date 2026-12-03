ALTER TABLE "Appointment" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'reception',
ADD COLUMN     "weddingId" TEXT;

CREATE TABLE "SalonHours" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "openMinute" INTEGER NOT NULL DEFAULT 540,
    "closeMinute" INTEGER NOT NULL DEFAULT 1260,
    "closedWeekdays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],

    CONSTRAINT "SalonHours_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StaffBlock" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT NOT NULL,

    CONSTRAINT "StaffBlock_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StockItem" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'piece',
    "retailPrice" DECIMAL(14,2) NOT NULL,
    "reorderLevel" DECIMAL(14,3) NOT NULL,

    CONSTRAINT "StockItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "kind" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WeddingBooking" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "eventDate" TEXT NOT NULL,
    "readyAt" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "guests" INTEGER NOT NULL,
    "estimate" DECIMAL(14,2) NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'inquiry',
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeddingBooking_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PayrollRecord" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "gross" DECIMAL(14,2) NOT NULL,
    "deduction" DECIMAL(14,2) NOT NULL,
    "net" DECIMAL(14,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "requestedBy" TEXT NOT NULL,
    "reviewedBy" TEXT,
    "reviewReason" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL,
    "paidOn" TEXT,
    "accountId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayrollRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WhatsAppConversation" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "phoneId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "state" JSONB NOT NULL DEFAULT '{}',
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppConversation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WhatsAppMessage" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "phoneId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "reply" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppMessage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SalonHours_tenantId_branchId_key" ON "SalonHours"("tenantId", "branchId");

CREATE INDEX "StaffBlock_tenantId_employeeId_startsAt_idx" ON "StaffBlock"("tenantId", "employeeId", "startsAt");

CREATE UNIQUE INDEX "StaffBlock_tenantId_id_key" ON "StaffBlock"("tenantId", "id");

CREATE UNIQUE INDEX "StockItem_tenantId_id_key" ON "StockItem"("tenantId", "id");

CREATE UNIQUE INDEX "StockItem_tenantId_branchId_sku_key" ON "StockItem"("tenantId", "branchId", "sku");

CREATE INDEX "StockMovement_tenantId_itemId_idx" ON "StockMovement"("tenantId", "itemId");

CREATE UNIQUE INDEX "StockMovement_tenantId_id_key" ON "StockMovement"("tenantId", "id");

CREATE UNIQUE INDEX "WeddingBooking_tenantId_id_key" ON "WeddingBooking"("tenantId", "id");

CREATE INDEX "PayrollRecord_tenantId_employeeId_idx" ON "PayrollRecord"("tenantId", "employeeId");

CREATE UNIQUE INDEX "PayrollRecord_tenantId_id_key" ON "PayrollRecord"("tenantId", "id");

CREATE UNIQUE INDEX "WhatsAppConversation_tenantId_phoneId_phone_key" ON "WhatsAppConversation"("tenantId", "phoneId", "phone");

CREATE UNIQUE INDEX "WhatsAppMessage_providerId_key" ON "WhatsAppMessage"("providerId");

CREATE INDEX "WhatsAppMessage_tenantId_status_idx" ON "WhatsAppMessage"("tenantId", "status");
ALTER TABLE "SalonHours" ADD FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id");
ALTER TABLE "SalonHours" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SalonHours" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "SalonHours" USING ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false') WITH CHECK ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false');

ALTER TABLE "StaffBlock" ADD FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id");
ALTER TABLE "StaffBlock" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StaffBlock" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "StaffBlock" USING ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false') WITH CHECK ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false');

ALTER TABLE "StockItem" ADD FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id");
ALTER TABLE "StockItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StockItem" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "StockItem" USING ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false') WITH CHECK ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false');

ALTER TABLE "StockMovement" ADD FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id");
ALTER TABLE "StockMovement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StockMovement" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "StockMovement" USING ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false') WITH CHECK ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false');

ALTER TABLE "WeddingBooking" ADD FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id");
ALTER TABLE "WeddingBooking" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeddingBooking" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "WeddingBooking" USING ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false') WITH CHECK ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false');

ALTER TABLE "PayrollRecord" ADD FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id");
ALTER TABLE "PayrollRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PayrollRecord" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "PayrollRecord" USING ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false') WITH CHECK ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false');

ALTER TABLE "WhatsAppConversation" ADD FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id");
ALTER TABLE "WhatsAppConversation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WhatsAppConversation" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "WhatsAppConversation" USING ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false') WITH CHECK ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false');

ALTER TABLE "WhatsAppMessage" ADD FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id");
ALTER TABLE "WhatsAppMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WhatsAppMessage" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "WhatsAppMessage" USING ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false') WITH CHECK ("tenantId"=current_setting('app.tenant_id',true) AND current_setting('app.platform',true)='false');
ALTER TABLE "SalonHours" ADD FOREIGN KEY ("tenantId","branchId") REFERENCES "Branch"("tenantId","id");
ALTER TABLE "StaffBlock" ADD FOREIGN KEY ("tenantId","branchId") REFERENCES "Branch"("tenantId","id");
ALTER TABLE "StockItem" ADD FOREIGN KEY ("tenantId","branchId") REFERENCES "Branch"("tenantId","id");
ALTER TABLE "StockMovement" ADD FOREIGN KEY ("tenantId","branchId") REFERENCES "Branch"("tenantId","id");
ALTER TABLE "WeddingBooking" ADD FOREIGN KEY ("tenantId","branchId") REFERENCES "Branch"("tenantId","id");
ALTER TABLE "PayrollRecord" ADD FOREIGN KEY ("tenantId","branchId") REFERENCES "Branch"("tenantId","id");
ALTER TABLE "StaffBlock" ADD FOREIGN KEY ("tenantId","employeeId") REFERENCES "Employee"("tenantId","id");
ALTER TABLE "PayrollRecord" ADD FOREIGN KEY ("tenantId","employeeId") REFERENCES "Employee"("tenantId","id");
ALTER TABLE "StockMovement" ADD FOREIGN KEY ("tenantId","itemId") REFERENCES "StockItem"("tenantId","id"), ADD CHECK ("quantity" <> 0), ADD CHECK ("kind" IN ('received','used','sold','adjustment'));
ALTER TABLE "StockItem" ADD CHECK ("retailPrice" >= 0 AND "reorderLevel" >= 0);
ALTER TABLE "WeddingBooking" ADD FOREIGN KEY ("tenantId","customerId") REFERENCES "Customer"("tenantId","id"), ADD CHECK ("guests">0 AND "estimate">=0), ADD CHECK ("status" IN ('inquiry','confirmed','completed','cancelled'));
ALTER TABLE "Appointment" ADD FOREIGN KEY ("tenantId","weddingId") REFERENCES "WeddingBooking"("tenantId","id"), ADD CHECK ("source" IN ('reception','phone','whatsapp','wedding'));
ALTER TABLE "PayrollRecord" ADD FOREIGN KEY ("tenantId","accountId") REFERENCES "MoneyAccount"("tenantId","id"), ADD CHECK ("kind" IN ('salary','advance')), ADD CHECK ("status" IN ('submitted','approved','rejected','paid')), ADD CHECK ("gross">0 AND "deduction">=0 AND "net"="gross"-"deduction" AND "net">=0);
CREATE UNIQUE INDEX one_salary_per_period ON "PayrollRecord" ("tenantId","employeeId","period") WHERE "kind"='salary' AND "status" <> 'rejected';
ALTER TABLE "SalonHours" ADD CHECK ("openMinute">=0 AND "closeMinute"<=1440 AND "closeMinute">"openMinute");
ALTER TABLE "StaffBlock" ADD CHECK ("endsAt">"startsAt");
CREATE FUNCTION salon_immutable() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF current_user='saloon_erp_app' THEN RAISE EXCEPTION 'Ledger records are immutable'; END IF;
 RETURN COALESCE(NEW,OLD);
END $$;
CREATE TRIGGER stock_immutable BEFORE UPDATE OR DELETE ON "StockMovement" FOR EACH ROW EXECUTE FUNCTION salon_immutable();
CREATE FUNCTION payroll_paid_immutable() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF OLD.status='paid' AND current_user='saloon_erp_app' THEN RAISE EXCEPTION 'Paid payroll records are immutable'; END IF;
 RETURN COALESCE(NEW,OLD);
END $$;
CREATE TRIGGER payroll_paid_immutable BEFORE UPDATE OR DELETE ON "PayrollRecord" FOR EACH ROW EXECUTE FUNCTION payroll_paid_immutable();
