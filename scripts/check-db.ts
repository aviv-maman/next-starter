import { equal } from "node:assert/strict";
import { sql } from "drizzle-orm";
import { closeDb, getDb } from "../src/db/client.ts";

const db = getDb();
try {
  equal(getDb(), db);
  const result = await db.execute(sql`select 1 as value`);
  equal(result.rows[0]?.value, 1);
} finally {
  await closeDb();
}
