import "server-only";
import { eq } from "drizzle-orm";
import type { Locale } from "../i18n/locales.ts";
import { getDb } from "./client.ts";
import { userPreferences } from "./schema/user-preferences.ts";

export async function getUserPreferences(
  userId: string,
): Promise<{ communicationLocale: Locale | null } | undefined> {
  try {
    const [preferences] = await getDb()
      .select({ communicationLocale: userPreferences.communicationLocale })
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId));

    return preferences ?? { communicationLocale: null };
  } catch {
    process.stderr.write("Could not read account preferences.\n");

    return undefined;
  }
}

export async function saveCommunicationLocale(
  userId: string,
  communicationLocale: Locale | null,
): Promise<void> {
  await getDb()
    .insert(userPreferences, "userId", "communicationLocale")
    .values({ communicationLocale, userId })
    .onConflictDoUpdate({
      set: { communicationLocale },
      target: userPreferences.userId,
    });
}
