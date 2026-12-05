-- Add quantity column to QueueEvent for manual queue adjustments
ALTER TABLE "QueueEvent" ADD COLUMN IF NOT EXISTS "quantity" INTEGER NOT NULL DEFAULT 1;

-- Grant permission to runtime role
GRANT SELECT, INSERT, UPDATE, DELETE ON "QueueEvent" TO saloon_erp_app;
