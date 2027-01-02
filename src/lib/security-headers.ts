export const BASE_CONTENT_SECURITY_POLICY = {
  key: "Content-Security-Policy",
  value: "base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'none'",
} as const;

export const REPORT_ONLY_CSP = {
  directives: {
    "connect-src": "'self'",
    "font-src": "'self'",
    "frame-src": "'none'",
    "img-src": "'self' data: blob:",
  },
  enabled: false,
} as const;

const CSP_REPORT_PATH = "/api/csp-report";

const COMMON_SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  BASE_CONTENT_SECURITY_POLICY,
] as const;

export const STRICT_TRANSPORT_SECURITY = {
  key: "Strict-Transport-Security",
  value: "max-age=63072000",
} as const;

export function getSecurityHeaders(): { key: string; value: string }[] {
  if (!REPORT_ONLY_CSP.enabled) return [...COMMON_SECURITY_HEADERS];

  const rules = Object.entries(REPORT_ONLY_CSP.directives).map(
    ([name, sources]) => `${name} ${sources}`,
  );

  return [
    ...COMMON_SECURITY_HEADERS,
    { key: "Reporting-Endpoints", value: `csp="${CSP_REPORT_PATH}"` },
    {
      key: "Content-Security-Policy-Report-Only",
      value: [...rules, `report-uri ${CSP_REPORT_PATH}`, "report-to csp"].join("; "),
    },
  ];
}
