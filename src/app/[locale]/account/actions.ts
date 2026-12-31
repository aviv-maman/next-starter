"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { recordSecurityEvent } from "@/db/security-events";
import { revokeOtherSessions } from "@/db/sessions";
import { getAccountSession, getSession } from "@/features/auth/session";
import { redirect, redirectWithHash } from "@/i18n/navigation";
import { getFormLocale } from "@/i18n/request";
import { displayName, sessionId } from "@/lib/account-validation";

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
  const locale = getFormLocale(form);
  const t = await getTranslations({ locale, namespace: "Account" });
  if (!(form instanceof FormData)) return redirect({ href: "/", locale });
  const value = form.get("name");
  const draft = typeof value === "string" ? value : "";
  const result = await saveName(form.get("expectedUserId"), draft).catch((error: unknown) => {
    unstable_rethrow(error);

    return "failed" as const;
  });
  if (result === "stale") return redirect({ href: "/", locale });
  if (result === "invalid") return { draft, invalid: true, message: t("invalidName") };
  if (result === "failed") {
    process.stderr.write("Could not confirm the display name change.\n");

    return { draft, message: t("nameFailed") };
  }

  revalidatePath("/[locale]/account", "page");

  return { message: t("nameSaved") };
}

const target = z.discriminatedUnion("scope", [
  z.object({ scope: z.literal("one"), sessionId }),
  z.object({ scope: z.literal("all"), sessionId: z.null() }),
]);

type RevocationResult = "invalid" | "failed" | "unchanged" | "one" | "all";

async function revoke(form: FormData, locale: Locale): Promise<RevocationResult> {
  if (!(form instanceof FormData) || form.get("confirmed") !== "yes") return "invalid";
  const parsed = target.safeParse({ scope: form.get("scope"), sessionId: form.get("sessionId") });
  if (!parsed.success) return "invalid";

  const session = await getAccountSession();
  if (session === undefined) return "failed";
  if (!session || session.id !== form.get("expectedSessionId")) {
    return redirect({ href: "/", locale });
  }
  if (!session.isFresh) return redirect({ href: "/account", locale });

  const removed = await revokeOtherSessions(session.id, parsed.data).catch(() => undefined);
  if (removed === undefined) {
    process.stderr.write("Could not confirm account session revocation.\n");

    return "failed";
  }

  if (removed) {
    await recordSecurityEvent(
      session.user.id,
      parsed.data.scope === "one" ? "revokeSession" : "revokeAll",
    );
  }
  revalidatePath("/[locale]/account", "page");

  return removed ? parsed.data.scope : "unchanged";
}

export async function signOutOtherSessions(_previous: string, form: FormData): Promise<string> {
  const locale = getFormLocale(form);
  const result = await revoke(form, locale);
  const mode = (await headers()).get("sec-fetch-mode");
  // Native form navigation must finish on a GET, even when revocation failed.
  if (mode !== "cors" && mode !== "same-origin") {
    const notice = result === "one" || result === "all" ? "updated" : result;
    redirectWithHash(
      { href: { pathname: "/account", query: { sessions: notice } }, locale },
      "#other-sessions",
    );
  }

  const t = await getTranslations({ locale, namespace: "Account" });
  if (result === "invalid") return t("invalidSession");
  if (result === "failed") return t("revokeFailed");
  if (result === "unchanged") return t("sessionGone");

  return result === "one" ? t("revoked") : t("revokedAll");
}
