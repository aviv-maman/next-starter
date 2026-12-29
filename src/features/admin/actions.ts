"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { banUser, revokeSessions, unbanUser } from "@/db/admin";
import { canModerate } from "@/lib/permissions";
import { requireAdmin, userId } from "./users";

const command = z.discriminatedUnion("operation", [
  z.object({
    duration: z.enum(["1", "7", "30", "permanent"]),
    operation: z.literal("ban"),
    reason: z.string().trim().min(1).max(500),
  }),
  z.object({
    banRevision: z
      .string()
      .regex(/^\d{1,10}$/)
      .transform(Number)
      .pipe(z.int32().nonnegative()),
    operation: z.literal("unban"),
  }),
  z.object({ operation: z.literal("revokeSession"), sessionId: z.string().min(1).max(128) }),
  z.object({ operation: z.literal("revokeAll") }),
]);

async function applyChange(id: string, change: z.infer<typeof command>): Promise<boolean> {
  switch (change.operation) {
    case "ban":
      return banUser(
        id,
        change.reason,
        change.duration === "permanent"
          ? null
          : new Date(Date.now() + Number(change.duration) * 86_400_000),
      );
    case "unban":
      return unbanUser(id, change.banRevision);
    case "revokeSession":
      return revokeSessions(id, change.sessionId);
    case "revokeAll":
      return revokeSessions(id);
  }
}

export async function moderate(_previous: string, form: FormData): Promise<string> {
  await requireAdmin();
  const t = await getTranslations("Admin");
  const { isAdmin } = await import("@/lib/auth");
  if (!(form instanceof FormData) || form.get("confirmed") !== "yes") return t("invalid");
  const target = userId.safeParse(form.get("userId"));
  const change = command.safeParse(Object.fromEntries(form));
  if (!target.success || !change.success) return t("invalid");
  if (!canModerate(change.data.operation) || isAdmin(target.data)) return t("denied");

  let changed: boolean;
  try {
    changed = await applyChange(target.data, change.data);
  } catch {
    process.stderr.write("Could not confirm the administration change.\n");

    return t("failed");
  }

  revalidatePath(`/admin/${target.data}`);
  revalidatePath("/admin");

  return changed ? t("success") : t("stale");
}
