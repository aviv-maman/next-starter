export const baseContentSecurityPolicy = {
  key: "Content-Security-Policy",
  value: "base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'none'",
};

export const commonSecurityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  baseContentSecurityPolicy,
];

export const strictTransportSecurity = {
  key: "Strict-Transport-Security",
  value: "max-age=63072000",
};
