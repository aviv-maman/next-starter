import "server-only";
import { defineRelations } from "drizzle-orm";
import {
  drizzle,
  type Pool,
  type PostgresDatabase,
  type PostgresTransaction,
} from "drizzle-orm/postgres";
import { databaseSsl, databaseUrl } from "../env.ts";
import * as schema from "./schema/auth.ts";

const relations = { ...defineRelations(schema), ...schema.authRelations };
type Database = PostgresDatabase<typeof relations> & { $client: Pool };
export type DatabaseTransaction = PostgresTransaction<typeof relations>;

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
    relations,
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
