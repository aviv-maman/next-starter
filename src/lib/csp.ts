import "server-only";
import { LOCALES } from "../i18n/locales.ts";
import { REPORT_ONLY_CSP } from "./security-headers.ts";

const MAX_LOGS_PER_MINUTE = 30;

// Browsers report the effective directive even when a broader rule supplied the restriction.
// https://www.w3.org/TR/CSP3/#directive-fallback-list
const DIRECTIVE_FALLBACKS = new Map<string, readonly string[]>([
  ["child-src", ["default-src"]],
  ["connect-src", ["default-src"]],
  ["font-src", ["default-src"]],
  ["frame-src", ["child-src", "default-src"]],
  ["img-src", ["default-src"]],
  ["manifest-src", ["default-src"]],
  ["media-src", ["default-src"]],
  ["object-src", ["default-src"]],
  ["script-src", ["default-src"]],
  ["script-src-attr", ["script-src", "default-src"]],
  ["script-src-elem", ["script-src", "default-src"]],
  ["style-src", ["default-src"]],
  ["style-src-attr", ["style-src", "default-src"]],
  ["style-src-elem", ["style-src", "default-src"]],
  ["worker-src", ["child-src", "script-src", "default-src"]],
]);

const logged = new Set<string>();
let resetAt = 0;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Never log an arbitrary page path. Even paths without a query can contain private identifiers.
function pageGroup(url: string): string {
  const [, first, second] = URL.parse(url)?.pathname.split("/", 3) ?? [];
  const page = LOCALES.some((locale) => locale === first) ? (second ?? "") : first;
  if (page === "") return "/";
  if (page === "account" || page === "admin") return `/${page}`;

  return "other";
}

function destination(value: string): string {
  if (value === "inline" || value === "eval" || value === "wasm-eval") return value;
  // Browsers can reduce non-HTTP URLs to the scheme alone.
  if (["data", "blob", "ws", "wss"].includes(value)) return `${value}:`;

  const url = URL.parse(value);
  if (!url) return "other";
  if (url.protocol === "data:" || url.protocol === "blob:") return url.protocol;
  if (["http:", "https:", "ws:", "wss:"].includes(url.protocol) && url.origin.length <= 255) {
    return url.origin;
  }

  return "other";
}

function isReportedDirective(name: string): boolean {
  const { directives } = REPORT_ONLY_CSP;
  if (Object.hasOwn(directives, name)) return true;
  const fallbacks = DIRECTIVE_FALLBACKS.get(name);

  return fallbacks?.some((rule) => Object.hasOwn(directives, rule)) ?? false;
}

function logViolation(body: unknown): void {
  if (!isRecord(body) || (body.disposition !== undefined && body.disposition !== "report")) return;
  const rule = body.effectiveDirective ?? body["effective-directive"] ?? body["violated-directive"];
  const blocked = body.blockedURL ?? body["blocked-uri"];
  const page = body.documentURL ?? body["document-uri"];
  if (typeof rule !== "string" || typeof blocked !== "string" || typeof page !== "string") return;
  const directive = rule.split(" ", 1)[0];
  if (!directive || !isReportedDirective(directive)) return;

  const summary = `${directive} would block ${destination(blocked)} on ${pageGroup(page)}`;
  if (logged.has(summary)) return;
  logged.add(summary);
  process.stderr.write(`[csp-report] ${summary}\n`);
}

export function logCspReports(payload: unknown): void {
  const now = Date.now();
  if (now >= resetAt) {
    logged.clear();
    resetAt = now + 60_000;
  }

  // WebKit can send one modern report with the legacy application/csp-report media type.
  const reports: unknown[] = Array.isArray(payload) ? payload : [payload];
  for (const item of reports) {
    if (logged.size >= MAX_LOGS_PER_MINUTE) break;
    if (!isRecord(item)) continue;
    if (item.type === "csp-violation") logViolation(item.body);
    else if ("csp-report" in item) logViolation(item["csp-report"]);
  }
}
