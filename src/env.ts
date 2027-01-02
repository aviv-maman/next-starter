import { z } from "zod";

type RuntimeMode = "development" | "production";

function isAppOrigin(value: string, mode: RuntimeMode): boolean {
  const url = URL.parse(value);
  if (!url || url.origin !== value || url.port === "0") return false;

  return (
    url.protocol === "https:" ||
    (mode === "development" &&
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  );
}

export function validateRuntimeEnv(
  source: Record<string, string | undefined>,
  mode: RuntimeMode,
): { APP_ORIGIN?: string | undefined } {
  const schema = z.object({
    APP_ORIGIN: z
      .string()
      .refine((value) => isAppOrigin(value, mode))
      .optional(),
  });
  const result = schema.safeParse(source);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path[0]);
    throw new Error(`Invalid environment variables: ${names.join(", ")}`);
  }

  return result.data;
}
