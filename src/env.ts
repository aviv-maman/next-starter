import { z } from "zod";

export const databaseUrl = z.string().refine((value) => {
  const url = URL.parse(value);

  if (
    !url ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    url.port === "0" ||
    url.pathname.length <= 1 ||
    value.includes("\0") ||
    value.includes("?") ||
    value.includes("#")
  )
    return false;

  // Match the driver's decoding without exposing its error or the original URL.
  try {
    return [url.hostname, url.username, url.password, url.pathname].every(
      (part) => !decodeURIComponent(part).includes("\0"),
    );
  } catch {
    return false;
  }
});

export function databaseSsl(url: string): false | "verify-full" {
  const { hostname } = new URL(url);

  return hostname === "127.0.0.1" || hostname === "[::1]" ? false : "verify-full";
}

const emailSchema = z.object({
  EMAIL_FROM: z.email(),
  SMTP_HOST: z.union([z.string().regex(z.regexes.domain), z.literal(["127.0.0.1", "::1"])]),
  SMTP_PASSWORD: z.string().default(""),
  SMTP_PORT: z
    .string()
    .regex(/^[1-9]\d{0,4}$/)
    .transform(Number)
    .pipe(z.int().max(65_535)),
  SMTP_USER: z.string().trim().default(""),
});

export function getEmailConfig(
  source: Record<string, string | undefined>,
): z.infer<typeof emailSchema> | undefined {
  if (!Object.keys(emailSchema.shape).some((name) => source[name])) return;

  const result = emailSchema.safeParse(source);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path[0]);

    throw new Error(`Invalid environment variables: ${names.join(", ")}`);
  }

  const env = result.data;
  if (env.SMTP_HOST === "127.0.0.1" || env.SMTP_HOST === "::1") {
    if (env.SMTP_USER || env.SMTP_PASSWORD || env.SMTP_PORT === 465) {
      throw new Error("Use an SMTP hostname for authenticated or implicit TLS connections.");
    }
  } else if (!env.SMTP_USER || !env.SMTP_PASSWORD.trim()) {
    throw new Error("Set both SMTP_USER and SMTP_PASSWORD for remote email delivery.");
  }

  return env;
}

const schema = z.object({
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
  EMAIL_OTP_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  GITHUB_CLIENT_ID: z.string().trim().default(""),
  GITHUB_CLIENT_SECRET: z.string().trim().default(""),
  GOOGLE_CLIENT_ID: z.string().trim().default(""),
  GOOGLE_CLIENT_SECRET: z.string().trim().default(""),
  REGISTRATION_MODE: z.enum(["open", "invitation", "closed"]),
});

export function validateRuntimeEnv(
  source: Record<string, string | undefined>,
): z.infer<typeof schema> {
  const result = schema.safeParse(source);

  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path[0]);

    throw new Error(`Invalid environment variables: ${names.join(", ")}`);
  }

  for (const provider of ["GITHUB", "GOOGLE"] as const) {
    const id = result.data[`${provider}_CLIENT_ID`];
    const secret = result.data[`${provider}_CLIENT_SECRET`];
    if (Boolean(id) !== Boolean(secret)) {
      throw new Error(`Set both ${provider}_CLIENT_ID and ${provider}_CLIENT_SECRET or neither.`);
    }
  }
  const email = getEmailConfig(source);
  if (result.data.EMAIL_OTP_ENABLED && !email) {
    throw new Error("Configure SMTP to enable email sign-in.");
  }
  if (
    !result.data.GITHUB_CLIENT_ID &&
    !result.data.GOOGLE_CLIENT_ID &&
    !result.data.EMAIL_OTP_ENABLED
  ) {
    throw new Error("Configure at least one sign-in provider.");
  }

  return result.data;
}
