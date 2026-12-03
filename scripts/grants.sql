-- Supabase uses the database name postgres; local development uses saloon_erp.
DO $$ BEGIN
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO saloon_erp_app', current_database());
END $$;
GRANT USAGE ON SCHEMA public TO saloon_erp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO saloon_erp_app;
REVOKE UPDATE, DELETE ON "Audit" FROM saloon_erp_app;
GRANT EXECUTE ON FUNCTION lookup_invitation(text) TO saloon_erp_app;
REVOKE ALL ON "_prisma_migrations" FROM saloon_erp_app;

REVOKE UPDATE, DELETE ON "Receipt", "Allocation", "PaymentAdjustment", "Operation", "JobEvent" FROM saloon_erp_app;

REVOKE UPDATE, DELETE ON "MoneyEntry", "MoneyTransfer", "ExpensePayment", "ExpenseCredit", "ExpenseFile" FROM saloon_erp_app;

GRANT EXECUTE ON FUNCTION lookup_tenant_domain(text) TO saloon_erp_app;
REVOKE UPDATE, DELETE ON "StockMovement" FROM saloon_erp_app;
