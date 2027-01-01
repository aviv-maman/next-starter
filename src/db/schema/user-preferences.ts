import { pgEnum, pgTable, text } from "drizzle-orm/pg-core";
import { LOCALES } from "../../i18n/locales.ts";
import { user } from "./auth.ts";

export const communicationLocale = pgEnum("communication_locale", LOCALES);

export const userPreferences = pgTable("user_preferences", {
  communicationLocale: communicationLocale("communication_locale"),
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
});
