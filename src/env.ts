import { z } from "zod";

export const databaseUrl = z.string().refine((value) => {
  const url = URL.parse(value);

  if (
    !url ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    url.port === "0" ||
    url.pathname.length <= 1 ||
    value.includes("?") ||
    value.includes("#")
  )
    return false;

  // Match the driver's decoding without exposing its error or the original URL.
  try {
    decodeURIComponent(url.username);
    decodeURIComponent(url.password);
    decodeURIComponent(url.pathname);
  } catch {
    return false;
  }

  return true;
});

export function databaseSsl(url: string): false | "verify-full" {
  const { hostname } = new URL(url);

  return hostname === "127.0.0.1" || hostname === "[::1]" ? false : "verify-full";
}

const schema = z
  .object({
    ADMIN_USER_IDS: z
      .string()
      .default("")
      .transform((value) =>
        value
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    BETTER_AUTH_SECRET: z.string().trim().min(32),
    BETTER_AUTH_URL: z.string().refine((value) => {
      const url = URL.parse(value);
      if (!url || url.origin !== value) return false;

      return (
        url.protocol === "https:" ||
        (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
      );
    }),
    DATABASE_URL: databaseUrl,
    GITHUB_CLIENT_ID: z.string().trim().min(1),
    GITHUB_CLIENT_SECRET: z.string().trim().min(1),
    REGISTRATION_MODE: z.enum(["open", "invitation", "closed"]),
  })
  .partial()
  .required({ DATABASE_URL: true });

export function validateRuntimeEnv(
  source: Record<string, string | undefined>,
): z.infer<typeof schema> {
  const result = schema.safeParse(source);

  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path[0]);

    throw new Error(`Invalid environment variables: ${names.join(", ")}`);
  }

  return result.data;
}
