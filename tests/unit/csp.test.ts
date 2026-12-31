import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../../src/app/api/csp-report/route.ts";
import { getSecurityHeaders, REPORT_ONLY_CSP } from "../../src/lib/security-headers.ts";

const policy: {
  readonly directives: Readonly<Record<string, string>>;
  readonly enabled: boolean;
} = REPORT_ONLY_CSP;

function post(body: string, type = "application/reports+json"): Promise<Response> {
  return POST(
    new Request("https://app.example.com/api/csp-report", {
      body,
      headers: { "content-type": type },
      method: "POST",
    }),
  );
}

test("enabled CSP reporting sends every proposed rule and both reporting directives", (t) => {
  t.mock.property(policy, "enabled", true);
  const headers = new Map(getSecurityHeaders().map(({ key, value }) => [key, value]));
  equal(headers.get("Reporting-Endpoints"), 'csp="/api/csp-report"');
  const rules = headers.get("Content-Security-Policy-Report-Only")?.split("; ");
  ok(rules?.includes("report-uri /api/csp-report"));
  ok(rules?.includes("report-to csp"));
  for (const [name, sources] of Object.entries(policy.directives)) {
    ok(rules?.includes(`${name} ${sources}`), name);
  }
});

test("the CSP receiver rejects unsupported, malformed and oversized requests", async (t) => {
  t.mock.property(policy, "enabled", true);
  const { mock } = t.mock.method(process.stderr, "write", () => true);
  equal((await post("[]", "text/plain")).status, 415);
  equal((await post("{")).status, 400);
  // No Content-Length. This is under 16K characters but over 16 KiB of UTF-8.
  equal((await post(JSON.stringify("é".repeat(9000)))).status, 413);
  equal(mock.callCount(), 0);
});

test("CSP reports share a sanitized, bounded log across both browser formats", async (t) => {
  t.mock.property(policy, "enabled", true);
  t.mock.property(policy, "directives", {
    "connect-src": "'self'",
    "img-src": "'self'",
    "style-src": "'self'",
  });
  const { mock } = t.mock.method(process.stderr, "write", () => true);
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const body = {
    blockedURL: "https://cdn.example.com/private.png?key=secret",
    disposition: "report",
    documentURL: "https://app.example.com/en/admin/private-id?email=private",
    effectiveDirective: "img-src",
    sample: "private",
  };
  const report = { body, type: "csp-violation" };
  const batch = [
    report,
    { ...report, body: { ...body, blockedURL: "inline", effectiveDirective: "style-src-attr" } },
    { ...report, body: { ...body, blockedURL: "inline", effectiveDirective: "script-src-attr" } },
    { body: { ...body, blockedURL: "https://ignored.example.com" }, type: "deprecation" },
    { ...report, body: { ...body, effectiveDirective: "unknown\nprivate" } },
    { ...report, body: { ...body, blockedURL: "data:image/png,private", disposition: "enforce" } },
    null,
  ];
  equal((await post(JSON.stringify(batch), "application/reports+json; charset=utf-8")).status, 204);
  const legacy = {
    "blocked-uri": "https://cdn.example.com/another.png",
    "document-uri": body.documentURL,
    "violated-directive": "img-src 'self'",
  };
  const sendLegacy = (report: unknown): Promise<Response> =>
    post(JSON.stringify({ "csp-report": report }), "application/csp-report");
  equal((await sendLegacy(legacy)).status, 204);
  await sendLegacy({ ...legacy, "blocked-uri": "data:image/png,private" });
  await sendLegacy({ ...legacy, "blocked-uri": "data" });
  await sendLegacy({ ...legacy, "blocked-uri": "blob" });
  await sendLegacy({ ...legacy, "blocked-uri": "wss", "violated-directive": "connect-src" });
  const webkit = {
    body: {
      ...body,
      blockedURL: "https://images.example.com",
      documentURL: "https://app.example.com/en",
    },
    type: "csp-violation",
  };
  await post(JSON.stringify(webkit), "application/csp-report");
  deepStrictEqual(
    mock.calls.map((call) => call.arguments[0]),
    [
      "[csp-report] img-src would block https://cdn.example.com on /admin\n",
      "[csp-report] style-src-attr would block inline on /admin\n",
      "[csp-report] img-src would block data: on /admin\n",
      "[csp-report] img-src would block blob: on /admin\n",
      "[csp-report] connect-src would block wss: on /admin\n",
      "[csp-report] img-src would block https://images.example.com on /\n",
    ],
  );

  const burst = Array.from({ length: 40 }, (_, i) => ({
    ...report,
    body: { ...body, blockedURL: `https://images${i}.example.com` },
  }));
  await post(JSON.stringify(burst));
  equal(mock.callCount(), 30);
  now += 60_000;
  await sendLegacy(legacy);
  equal(mock.callCount(), 31);
});
