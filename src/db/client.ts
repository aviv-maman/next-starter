import "server-only";
import { drizzle, type Pool, type PostgresDatabase } from "drizzle-orm/postgres";
import { validateRuntimeEnv } from "../env.ts";

type Database = PostgresDatabase & { $client: Pool };

function connect(): Database {
  const { DATABASE_URL } = validateRuntimeEnv(process.env);
  const { hostname } = new URL(DATABASE_URL);
  const loopback = hostname === "127.0.0.1" || hostname === "[::1]";

  return drizzle({
    connection: {
      connectTimeout: 5000,
      idleTimeoutMillis: 30_000,
      max: 4,
      ssl: loopback ? false : "verify-full",
      url: DATABASE_URL,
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
