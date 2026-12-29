import { sql } from "drizzle-orm";
import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const invitation = pgTable("invitation", {
  codeHash: text("code_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true })
    .default(sql`now() + interval '168 hours'`)
    .notNull(),
  id: uuid("id").defaultRandom().primaryKey(),
});
