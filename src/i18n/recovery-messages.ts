import en from "../../messages/en-shared.json" with { type: "json" };

type RecoveryLabels = Readonly<{ failed: string; retry: string }>;

function plainText(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() && !/[{}<>]/u.test(value) ? value : fallback;
}

// Recovery must work even when the translator or root layout failed.
export function getRecoveryMessages(
  messages: Record<string, Record<string, unknown>>,
): RecoveryLabels {
  const errors = messages.Errors;

  return {
    ...errors,
    failed: plainText(errors?.failed, en.Errors.failed),
    retry: plainText(errors?.retry, en.Errors.retry),
  };
}
