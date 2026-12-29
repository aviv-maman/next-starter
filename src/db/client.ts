import "server-only";
import { drizzle, type Pool, type PostgresDatabase } from "drizzle-orm/postgres";
import { databaseSsl, databaseUrl } from "../env.ts";

type Database = PostgresDatabase & { $client: Pool };

function connect(): Database {
  const url = databaseUrl.safeParse(process.env.DATABASE_URL);
  if (!url.success) throw new Error("Invalid environment variables: DATABASE_URL");

  return drizzle({
    connection: {
      connectTimeout: 5000,
      idleTimeoutMillis: 30_000,
      max: 4,
      ssl: databaseSsl(url.data),
      url: url.data,
    },
  });
}

const runtime = globalThis as typeof globalThis & { starterDb?: Database };

export function getDb(): Database {
  runtime.starterDb ??= connect();

  return runtime.starterDb;
}

export async function closeDb(): Promise<void> {
  const db = runtime.starterDb;
  delete runtime.starterDb;
  await db?.$client.end();
}
