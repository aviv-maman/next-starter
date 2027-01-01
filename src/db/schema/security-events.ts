import { sql } from "drizzle-orm";
import { bigint, index, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth.ts";

export const securityAction = pgEnum("security_action", [
  "signIn",
  "link",
  "signOut",
  "revokeSession",
  "revokeAll",
  "changeEmail",
]);

export const securityEvent = pgTable(
  "security_event",
  {
    action: securityAction("action").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`clock_timestamp()`)
      .notNull(),
    id: bigint("id", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
    provider: text("provider"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("security_event_user_time_idx").on(table.userId, table.createdAt, table.id)],
);
