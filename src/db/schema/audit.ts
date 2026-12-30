import { sql } from "drizzle-orm";
import { bigint, check, integer, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const auditAction = pgEnum("audit_action", [
  "ban",
  "unban",
  "revokeSession",
  "revokeAll",
  "updateDisplayName",
  "editBan",
]);

export const auditEvent = pgTable(
  "audit_event",
  {
    action: auditAction("action").notNull(),
    actorId: text("actor_id").notNull(),
    affectedSessions: integer("affected_sessions").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`clock_timestamp()`)
      .notNull(),
    id: bigint("id", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
    targetId: text("target_id").notNull(),
  },
  (table) => [check("audit_event_affected_sessions_check", sql`${table.affectedSessions} >= 0`)],
);
