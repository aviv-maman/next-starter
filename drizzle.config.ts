import { defineConfig } from "drizzle-kit";
import { databaseSsl, databaseUrl } from "./src/env.ts";

function migrationUrl(): string {
  const result = databaseUrl.safeParse(process.env.MIGRATION_DATABASE_URL);
  if (!result.success) throw new Error("Invalid MIGRATION_DATABASE_URL");
  const url = result.data;

  return databaseSsl(url) ? `${url}?sslmode=verify-full` : url;
}

const url = process.argv[2] === "migrate" ? migrationUrl() : undefined;

export default defineConfig({
  dialect: "postgresql",
  out: "./drizzle",
  schema: "./src/db/schema",
  ...(url && { dbCredentials: { url } }),
});
