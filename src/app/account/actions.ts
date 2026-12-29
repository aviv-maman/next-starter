"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { getSession } from "@/features/auth/session";

const displayName = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[^\p{Cc}\p{Zl}\p{Zp}]+$/u);

type NameResult = Readonly<{ message: string; draft?: string; invalid?: boolean }>;

async function saveName(
  expectedUserId: FormDataEntryValue | null,
  draft: string,
): Promise<"stale" | "invalid" | "failed" | "saved"> {
  const session = await getSession();
  // The rendered ID only detects a switch. Better Auth identifies the user from the request.
  if (!session || session.user.id !== expectedUserId) return "stale";

  const name = displayName.safeParse(draft);
  if (!name.success) return "invalid";
  if (name.data === session.user.name) return "saved";

  const { auth } = await import("@/lib/auth");
  const { status } = await auth.api.updateUser({
    body: { name: name.data },
    headers: await headers(),
  });

  return status ? "saved" : "failed";
}

export async function updateDisplayName(
  _previous: NameResult | null,
  form: FormData,
): Promise<NameResult> {
  const t = await getTranslations("Account");
  if (!(form instanceof FormData)) redirect("/");
  const value = form.get("name");
  const draft = typeof value === "string" ? value : "";
  const result = await saveName(form.get("expectedUserId"), draft).catch(() => "failed" as const);
  if (result === "stale") redirect("/");
  if (result === "invalid") return { draft, invalid: true, message: t("invalidName") };
  if (result === "failed") {
    process.stderr.write("Could not confirm the display name change.\n");

    return { draft, message: t("nameFailed") };
  }

  revalidatePath("/account");

  return { message: t("nameSaved") };
}
