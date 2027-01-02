import en from "../../messages/en-shared.json" with { type: "json" };

export type RecoveryLabels = Readonly<Record<keyof typeof en.Errors, string>>;

function plainText(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() && !/[{}<>]/u.test(value) ? value : fallback;
}

// Recovery must work even when the translator or root layout failed.
export function getRecoveryMessages(
  messages: Record<string, Record<string, unknown>>,
): RecoveryLabels {
  const errors = messages.Errors;

  return {
    failed: plainText(errors?.failed, en.Errors.failed),
    hint: plainText(errors?.hint, en.Errors.hint),
    home: plainText(errors?.home, en.Errors.home),
    retry: plainText(errors?.retry, en.Errors.retry),
  };
}
