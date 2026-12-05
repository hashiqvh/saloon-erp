-- DropForeignKey
ALTER TABLE "Allocation" DROP CONSTRAINT "Allocation_invoiceId_fk";

-- DropForeignKey
ALTER TABLE "Allocation" DROP CONSTRAINT "Allocation_receiptId_fk";

-- DropForeignKey
ALTER TABLE "Allocation" DROP CONSTRAINT "Allocation_tenant_fk";

-- DropForeignKey
ALTER TABLE "Applicant" DROP CONSTRAINT "Applicant_tenantId_customerId_fkey";

-- DropForeignKey
ALTER TABLE "ApplicationWorkflow" DROP CONSTRAINT "ApplicationWorkflow_tenantId_serviceId_fkey";

-- DropForeignKey
ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_tenantId_branchId_fkey";

-- DropForeignKey
ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_tenantId_customerId_fkey";

-- DropForeignKey
ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_tenantId_employeeId_fkey";

-- DropForeignKey
ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_tenantId_serviceId_fkey";

-- DropForeignKey
ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_tenantId_weddingId_fkey";

-- DropForeignKey
ALTER TABLE "Approval" DROP CONSTRAINT "Approval_branchId_fk";

-- DropForeignKey
ALTER TABLE "Approval" DROP CONSTRAINT "Approval_tenant_fk";

-- DropForeignKey
ALTER TABLE "Asset" DROP CONSTRAINT "Asset_customerId_fk";

-- DropForeignKey
ALTER TABLE "Asset" DROP CONSTRAINT "Asset_jobId_fk";

-- DropForeignKey
ALTER TABLE "Asset" DROP CONSTRAINT "Asset_tenantId_applicantRecordId_fkey";

-- DropForeignKey
ALTER TABLE "Asset" DROP CONSTRAINT "Asset_tenant_fk";

-- DropForeignKey
ALTER TABLE "BankDetail" DROP CONSTRAINT "BankDetail_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "Bill" DROP CONSTRAINT "Bill_branchId_fk";

-- DropForeignKey
ALTER TABLE "Bill" DROP CONSTRAINT "Bill_customerId_fk";

-- DropForeignKey
ALTER TABLE "Bill" DROP CONSTRAINT "Bill_parentId_fk";

-- DropForeignKey
ALTER TABLE "Bill" DROP CONSTRAINT "Bill_sourceQuoteId_fk";

-- DropForeignKey
ALTER TABLE "Bill" DROP CONSTRAINT "Bill_tenantId_applicantRecordId_fkey";

-- DropForeignKey
ALTER TABLE "Bill" DROP CONSTRAINT "Bill_tenantId_clonedFromId_fkey";

-- DropForeignKey
ALTER TABLE "Bill" DROP CONSTRAINT "Bill_tenant_fk";

-- DropForeignKey
ALTER TABLE "Bill" DROP CONSTRAINT "bill_bank_fk";

-- DropForeignKey
ALTER TABLE "CashShift" DROP CONSTRAINT "CashShift_accountId_fk";

-- DropForeignKey
ALTER TABLE "CashShift" DROP CONSTRAINT "CashShift_branchId_fk";

-- DropForeignKey
ALTER TABLE "CashShift" DROP CONSTRAINT "CashShift_tenant_fk";

-- DropForeignKey
ALTER TABLE "CreditTransfer" DROP CONSTRAINT "CreditTransfer_tenantId_invoiceId_fkey";

-- DropForeignKey
ALTER TABLE "CreditTransfer" DROP CONSTRAINT "CreditTransfer_tenantId_receiptId_fkey";

-- DropForeignKey
ALTER TABLE "Customer" DROP CONSTRAINT "Customer_companyId_fk";

-- DropForeignKey
ALTER TABLE "Customer" DROP CONSTRAINT "Customer_tenant_fk";

-- DropForeignKey
ALTER TABLE "CustomerDocument" DROP CONSTRAINT "CustomerDocument_tenant_fk";

-- DropForeignKey
ALTER TABLE "CustomerDocument" DROP CONSTRAINT "document_asset_fk";

-- DropForeignKey
ALTER TABLE "CustomerDocument" DROP CONSTRAINT "document_customer_fk";

-- DropForeignKey
ALTER TABLE "DailyClosing" DROP CONSTRAINT "DailyClosing_branchId_fk";

-- DropForeignKey
ALTER TABLE "DailyClosing" DROP CONSTRAINT "DailyClosing_tenant_fk";

-- DropForeignKey
ALTER TABLE "DocumentSequence" DROP CONSTRAINT "DocumentSequence_branchId_fk";

-- DropForeignKey
ALTER TABLE "DocumentSequence" DROP CONSTRAINT "DocumentSequence_tenant_fk";

-- DropForeignKey
ALTER TABLE "Employee" DROP CONSTRAINT "Employee_tenant_fk";

-- DropForeignKey
ALTER TABLE "Employee" DROP CONSTRAINT "employee_branch_fk";

-- DropForeignKey
ALTER TABLE "Employee" DROP CONSTRAINT "employee_user_fk";

-- DropForeignKey
ALTER TABLE "EmployeeDocument" DROP CONSTRAINT "EmployeeDocument_tenantId_employeeId_fkey";

-- DropForeignKey
ALTER TABLE "Expense" DROP CONSTRAINT "Expense_branchId_fk";

-- DropForeignKey
ALTER TABLE "Expense" DROP CONSTRAINT "Expense_categoryId_fk";

-- DropForeignKey
ALTER TABLE "Expense" DROP CONSTRAINT "Expense_jobId_fk";

-- DropForeignKey
ALTER TABLE "Expense" DROP CONSTRAINT "Expense_supplierId_fk";

-- DropForeignKey
ALTER TABLE "Expense" DROP CONSTRAINT "Expense_tenantId_centralAccountId_fkey";

-- DropForeignKey
ALTER TABLE "Expense" DROP CONSTRAINT "Expense_tenant_fk";

-- DropForeignKey
ALTER TABLE "ExpenseCategory" DROP CONSTRAINT "ExpenseCategory_tenant_fk";

-- DropForeignKey
ALTER TABLE "ExpenseCredit" DROP CONSTRAINT "ExpenseCredit_branchId_fk";

-- DropForeignKey
ALTER TABLE "ExpenseCredit" DROP CONSTRAINT "ExpenseCredit_expenseId_fk";

-- DropForeignKey
ALTER TABLE "ExpenseCredit" DROP CONSTRAINT "ExpenseCredit_tenant_fk";

-- DropForeignKey
ALTER TABLE "ExpenseFile" DROP CONSTRAINT "ExpenseFile_expenseId_fk";

-- DropForeignKey
ALTER TABLE "ExpenseFile" DROP CONSTRAINT "ExpenseFile_tenant_fk";

-- DropForeignKey
ALTER TABLE "ExpensePayment" DROP CONSTRAINT "ExpensePayment_accountId_fk";

-- DropForeignKey
ALTER TABLE "ExpensePayment" DROP CONSTRAINT "ExpensePayment_branchId_fk";

-- DropForeignKey
ALTER TABLE "ExpensePayment" DROP CONSTRAINT "ExpensePayment_expenseId_fk";

-- DropForeignKey
ALTER TABLE "ExpensePayment" DROP CONSTRAINT "ExpensePayment_reversedId_fk";

-- DropForeignKey
ALTER TABLE "ExpensePayment" DROP CONSTRAINT "ExpensePayment_tenant_fk";

-- DropForeignKey
ALTER TABLE "Job" DROP CONSTRAINT "Job_applicantId_fk";

-- DropForeignKey
ALTER TABLE "Job" DROP CONSTRAINT "Job_assigneeId_fk";

-- DropForeignKey
ALTER TABLE "Job" DROP CONSTRAINT "Job_billId_fk";

-- DropForeignKey
ALTER TABLE "Job" DROP CONSTRAINT "Job_branchId_fk";

-- DropForeignKey
ALTER TABLE "Job" DROP CONSTRAINT "Job_customerId_fk";

-- DropForeignKey
ALTER TABLE "Job" DROP CONSTRAINT "Job_serviceId_fk";

-- DropForeignKey
ALTER TABLE "Job" DROP CONSTRAINT "Job_tenantId_applicantRecordId_fkey";

-- DropForeignKey
ALTER TABLE "Job" DROP CONSTRAINT "Job_tenantId_parentJobId_fkey";

-- DropForeignKey
ALTER TABLE "Job" DROP CONSTRAINT "Job_tenant_fk";

-- DropForeignKey
ALTER TABLE "JobEvent" DROP CONSTRAINT "JobEvent_jobId_fk";

-- DropForeignKey
ALTER TABLE "JobEvent" DROP CONSTRAINT "JobEvent_tenant_fk";

-- DropForeignKey
ALTER TABLE "MoneyAccount" DROP CONSTRAINT "MoneyAccount_branchId_fk";

-- DropForeignKey
ALTER TABLE "MoneyAccount" DROP CONSTRAINT "MoneyAccount_tenant_fk";

-- DropForeignKey
ALTER TABLE "MoneyEntry" DROP CONSTRAINT "MoneyEntry_accountId_fk";

-- DropForeignKey
ALTER TABLE "MoneyEntry" DROP CONSTRAINT "MoneyEntry_branchId_fk";

-- DropForeignKey
ALTER TABLE "MoneyEntry" DROP CONSTRAINT "MoneyEntry_shiftId_fk";

-- DropForeignKey
ALTER TABLE "MoneyEntry" DROP CONSTRAINT "MoneyEntry_tenant_fk";

-- DropForeignKey
ALTER TABLE "MoneyTransfer" DROP CONSTRAINT "MoneyTransfer_fromId_fk";

-- DropForeignKey
ALTER TABLE "MoneyTransfer" DROP CONSTRAINT "MoneyTransfer_reversedId_fk";

-- DropForeignKey
ALTER TABLE "MoneyTransfer" DROP CONSTRAINT "MoneyTransfer_tenant_fk";

-- DropForeignKey
ALTER TABLE "MoneyTransfer" DROP CONSTRAINT "MoneyTransfer_toId_fk";

-- DropForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT "Notification_actorId_fkey";

-- DropForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT "Notification_tenantId_branchId_fkey";

-- DropForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT "Notification_tenantId_customerId_fkey";

-- DropForeignKey
ALTER TABLE "Operation" DROP CONSTRAINT "Operation_tenant_fk";

-- DropForeignKey
ALTER TABLE "Package" DROP CONSTRAINT "Package_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "PaymentAdjustment" DROP CONSTRAINT "PaymentAdjustment_receiptId_fk";

-- DropForeignKey
ALTER TABLE "PaymentAdjustment" DROP CONSTRAINT "PaymentAdjustment_tenant_fk";

-- DropForeignKey
ALTER TABLE "PayrollRecord" DROP CONSTRAINT "PayrollRecord_tenantId_accountId_fkey";

-- DropForeignKey
ALTER TABLE "PayrollRecord" DROP CONSTRAINT "PayrollRecord_tenantId_branchId_fkey";

-- DropForeignKey
ALTER TABLE "PayrollRecord" DROP CONSTRAINT "PayrollRecord_tenantId_employeeId_fkey";

-- DropForeignKey
ALTER TABLE "PayrollRecord" DROP CONSTRAINT "PayrollRecord_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "Receipt" DROP CONSTRAINT "Receipt_branchId_fk";

-- DropForeignKey
ALTER TABLE "Receipt" DROP CONSTRAINT "Receipt_customerId_fk";

-- DropForeignKey
ALTER TABLE "Receipt" DROP CONSTRAINT "Receipt_tenant_fk";

-- DropForeignKey
ALTER TABLE "SalonHours" DROP CONSTRAINT "SalonHours_tenantId_branchId_fkey";

-- DropForeignKey
ALTER TABLE "SalonHours" DROP CONSTRAINT "SalonHours_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "Service" DROP CONSTRAINT "Service_tenant_fk";

-- DropForeignKey
ALTER TABLE "Service" DROP CONSTRAINT "service_category_fk";

-- DropForeignKey
ALTER TABLE "Service" DROP CONSTRAINT "service_location_fk";

-- DropForeignKey
ALTER TABLE "ServiceCategory" DROP CONSTRAINT "ServiceCategory_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "ServiceCategory" DROP CONSTRAINT "ServiceCategory_tenantId_parentId_fkey";

-- DropForeignKey
ALTER TABLE "ServiceLocation" DROP CONSTRAINT "ServiceLocation_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "ServicePrice" DROP CONSTRAINT "ServicePrice_tenantId_branchId_fkey";

-- DropForeignKey
ALTER TABLE "ServicePrice" DROP CONSTRAINT "ServicePrice_tenantId_serviceId_fkey";

-- DropForeignKey
ALTER TABLE "StaffBlock" DROP CONSTRAINT "StaffBlock_tenantId_branchId_fkey";

-- DropForeignKey
ALTER TABLE "StaffBlock" DROP CONSTRAINT "StaffBlock_tenantId_employeeId_fkey";

-- DropForeignKey
ALTER TABLE "StaffBlock" DROP CONSTRAINT "StaffBlock_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "StockItem" DROP CONSTRAINT "StockItem_tenantId_branchId_fkey";

-- DropForeignKey
ALTER TABLE "StockItem" DROP CONSTRAINT "StockItem_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "StockMovement" DROP CONSTRAINT "StockMovement_tenantId_branchId_fkey";

-- DropForeignKey
ALTER TABLE "StockMovement" DROP CONSTRAINT "StockMovement_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "StockMovement" DROP CONSTRAINT "StockMovement_tenantId_itemId_fkey";

-- DropForeignKey
ALTER TABLE "Supplier" DROP CONSTRAINT "Supplier_tenant_fk";

-- DropForeignKey
ALTER TABLE "TenantDomain" DROP CONSTRAINT "TenantDomain_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "WeddingBooking" DROP CONSTRAINT "WeddingBooking_tenantId_branchId_fkey";

-- DropForeignKey
ALTER TABLE "WeddingBooking" DROP CONSTRAINT "WeddingBooking_tenantId_customerId_fkey";

-- DropForeignKey
ALTER TABLE "WeddingBooking" DROP CONSTRAINT "WeddingBooking_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "WhatsAppConversation" DROP CONSTRAINT "WhatsAppConversation_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "WhatsAppMessage" DROP CONSTRAINT "WhatsAppMessage_tenantId_fkey";

-- CreateTable
CREATE TABLE "ShopState" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'closed',
    "reopenAt" TIMESTAMP(3),
    "closedReason" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QueueEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amountPaid" DECIMAL(14,2),
    "ref" TEXT NOT NULL DEFAULT '',
    "recordedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QueueEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PageView" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PageView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShopState_tenantId_branchId_key" ON "ShopState"("tenantId", "branchId");

-- CreateIndex
CREATE INDEX "QueueEvent_tenantId_branchId_createdAt_idx" ON "QueueEvent"("tenantId", "branchId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "QueueEvent_tenantId_id_key" ON "QueueEvent"("tenantId", "id");

-- CreateIndex
CREATE INDEX "ActivityEvent_tenantId_branchId_createdAt_idx" ON "ActivityEvent"("tenantId", "branchId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityEvent_tenantId_id_key" ON "ActivityEvent"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PageView_tenantId_date_key" ON "PageView"("tenantId", "date");

-- AddForeignKey
ALTER TABLE "TenantDomain" ADD CONSTRAINT "TenantDomain_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "applicant_customer" RENAME TO "Applicant_tenantId_customerId_idx";

-- RenameIndex
ALTER INDEX "credit_transfer_lookup" RENAME TO "CreditTransfer_tenantId_receiptId_invoiceId_idx";

-- RenameIndex
ALTER INDEX "employee_document_lookup" RENAME TO "EmployeeDocument_tenantId_employeeId_idx";

-- RenameIndex
ALTER INDEX "notification_dispatch" RENAME TO "Notification_tenantId_status_scheduledAt_idx";

-- ── Paddlecraft: runtime role grants + RLS ─────────────────────────────────────
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "ShopState"    TO saloon_erp_app;
GRANT SELECT, INSERT               ON TABLE "QueueEvent"    TO saloon_erp_app;
GRANT SELECT, INSERT               ON TABLE "ActivityEvent" TO saloon_erp_app;
GRANT SELECT, INSERT, UPDATE       ON TABLE "PageView"      TO saloon_erp_app;

ALTER TABLE "ShopState"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ShopState"    FORCE  ROW LEVEL SECURITY;
ALTER TABLE "QueueEvent"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "QueueEvent"   FORCE  ROW LEVEL SECURITY;
ALTER TABLE "ActivityEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ActivityEvent" FORCE  ROW LEVEL SECURITY;
ALTER TABLE "PageView"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PageView"     FORCE  ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "ShopState"
  USING (current_setting('app.platform',true)='true' OR "tenantId"=current_setting('app.tenant_id',true))
  WITH CHECK (current_setting('app.platform',true)='true' OR "tenantId"=current_setting('app.tenant_id',true));
CREATE POLICY tenant_isolation ON "QueueEvent"
  USING (current_setting('app.platform',true)='true' OR "tenantId"=current_setting('app.tenant_id',true))
  WITH CHECK (current_setting('app.platform',true)='true' OR "tenantId"=current_setting('app.tenant_id',true));
CREATE POLICY tenant_isolation ON "ActivityEvent"
  USING (current_setting('app.platform',true)='true' OR "tenantId"=current_setting('app.tenant_id',true))
  WITH CHECK (current_setting('app.platform',true)='true' OR "tenantId"=current_setting('app.tenant_id',true));
CREATE POLICY tenant_isolation ON "PageView"
  USING (current_setting('app.platform',true)='true' OR "tenantId"=current_setting('app.tenant_id',true))
  WITH CHECK (current_setting('app.platform',true)='true' OR "tenantId"=current_setting('app.tenant_id',true));
