"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import {
  banUser,
  editBan,
  type ModerationIds,
  revokeSessions,
  unbanUser,
  updateDisplayName,
} from "@/db/admin";
import { getPathname, redirect, redirectWithHash } from "@/i18n/navigation";
import { getFormLocale } from "@/i18n/request";
import { displayName, sessionId } from "@/lib/account-validation";
import { canModerate } from "@/lib/permissions";
import { requireAdmin, userId } from "./users";

const banRevision = z
  .string()
  .regex(/^\d{1,10}$/)
  .transform(Number)
  .pipe(z.int32().nonnegative());
const reason = z.string().trim().min(1).max(500);
const duration = z
  .enum(["1", "7", "30", "permanent"])
  .transform((value) => (value === "permanent" ? null : Number(value) * 86_400_000));

const command = z.discriminatedUnion("operation", [
  z.object({ duration, operation: z.literal("ban"), reason }),
  z.object({
    banRevision,
    duration: duration.or(z.literal("keep")),
    operation: z.literal("editBan"),
    reason,
  }),
  z.object({ banRevision, operation: z.literal("unban") }),
  z.object({
    expectedName: z.string(),
    name: displayName,
    operation: z.literal("updateDisplayName"),
  }),
  z.object({ operation: z.literal("revokeSession"), sessionId }),
  z.object({ operation: z.literal("revokeAll") }),
]);

async function applyChange(ids: ModerationIds, change: z.infer<typeof command>): Promise<boolean> {
  switch (change.operation) {
    case "ban":
      return banUser(
        ids,
        change.reason,
        change.duration === null ? null : new Date(Date.now() + change.duration),
      );
    case "editBan":
      return editBan(ids, change.banRevision, change.reason, change.duration);
    case "unban":
      return unbanUser(ids, change.banRevision);
    case "updateDisplayName":
      return updateDisplayName(ids, change.expectedName, change.name);
    case "revokeSession":
      return revokeSessions(ids, change.sessionId);
    case "revokeAll":
      return revokeSessions(ids);
  }
}

export async function moderate(_previous: string, form: FormData): Promise<string> {
  const locale = getFormLocale(form);
  const admin = await requireAdmin(locale);
  const t = await getTranslations({ locale, namespace: "Admin" });
  const { isAdmin } = await import("@/lib/auth");
  if (!(form instanceof FormData) || form.get("confirmed") !== "yes") return t("invalid");
  if (form.get("expectedSessionId") !== admin.id) return redirect({ href: "/account", locale });
  if (!admin.isFresh) redirectWithHash({ href: "/account", locale }, "#sign-in-methods");
  const target = userId.safeParse(form.get("userId"));
  const change = command.safeParse(Object.fromEntries(form));
  if (!target.success) return t("invalid");
  if (!change.success) {
    if (change.error.issues.some((issue) => issue.path[0] === "name")) {
      const account = await getTranslations({ locale, namespace: "Account" });

      return account("invalidName");
    }

    return t("invalid");
  }
  if (!canModerate(change.data.operation) || isAdmin(target.data)) return t("denied");

  let changed: boolean;
  try {
    changed = await applyChange({ actorId: admin.user.id, targetId: target.data }, change.data);
  } catch {
    process.stderr.write("Could not confirm the administration change.\n");

    return t("failed");
  }

  revalidatePath(
    getPathname({ href: { params: { userId: target.data }, pathname: "/admin/[userId]" }, locale }),
  );
  revalidatePath("/[locale]/admin", "page");

  return changed ? t("success") : t("stale");
}
