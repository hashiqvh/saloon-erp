import "dotenv/config";
import { defineConfig } from "prisma/config";
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Client generation during deployment does not need database credentials.
  // Migration commands still require DIRECT_DATABASE_URL.
  datasource: { url: process.env.DIRECT_DATABASE_URL },
});
