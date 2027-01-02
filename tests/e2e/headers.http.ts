import { expect } from "@playwright/test";
import { REPORT_ONLY_CSP } from "../../src/lib/security-headers.ts";
import { test } from "../fixture.ts";

test("language negotiation respects explicit URLs and advertises both languages", async ({
  request,
}) => {
  for (const [language, cookie, path] of [
    ["he-IL", "", "/he"],
    ["fr", "", "/en"],
    ["en", "NEXT_LOCALE=he", "/he"],
    ["he", "NEXT_LOCALE=fr", "/he"],
  ] as const) {
    const response = await request.get("/", {
      headers: { "accept-language": language, cookie },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);
    expect(new URL(response.headers().location ?? "", response.url()).pathname).toBe(path);
  }
  for (const path of ["/en", "/he"]) {
    const other = path === "/en" ? "he" : "en";
    const response = await request.get(path, {
      headers: { "accept-language": other, cookie: `NEXT_LOCALE=${other}` },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(200);
    expect(response.headers()["set-cookie"]).toContain(`NEXT_LOCALE=${path.slice(1)}`);
    expect(response.headers()["set-cookie"]).toContain("Max-Age=31536000");
    const links = response.headers().link;
    for (const [language, href] of Object.entries({ en: "/en", he: "/he", "x-default": "/" })) {
      expect(links).toContain(
        `<${new URL(href, response.url())}>; rel="alternate"; hreflang="${language}"`,
      );
    }
  }
});

test("unprefixed pages keep their query and static files keep their URL", async ({ request }) => {
  const response = await request.get("/missing?tag=a&page=2", {
    headers: { "accept-language": "fr" },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(307);
  const location = new URL(response.headers().location ?? "", response.url());
  expect(location.pathname + location.search).toBe("/en/missing?tag=a&page=2");
  expect(response.headers()["set-cookie"]).toBeUndefined();
  const asset = await request.get("/cursor.svg", { maxRedirects: 0 });
  expect(asset.headers()["content-type"]).toContain("image/svg+xml");
});

test("unsupported locales redirect before the 404 while missing files return it directly", async ({
  request,
}) => {
  for (const locale of ["en", "he"]) {
    const response = await request.get("/fr", {
      headers: { "accept-language": locale, cookie: "" },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);
    const destination = new URL(response.headers().location ?? "", response.url());
    expect(destination.href).toBe(new URL(`/${locale}/fr`, response.url()).href);
    const missing = await request.get(destination.href, { maxRedirects: 0 });
    expect(missing.status()).toBe(404);
  }
  const file = await request.get("/he/missing.png", { maxRedirects: 0 });
  expect(file.status()).toBe(404);
});

test("the home page and missing routes send the security headers", async ({ request }) => {
  for (const [path, status] of [
    ["/en", 200],
    ["/en/missing", 404],
    ["/api/missing", 404],
    ["/api/auth/get-session", 404],
    ["/api/missing.txt", 404],
    ["/_next/missing", 404],
  ] as const) {
    const response = await request.get(path, { maxRedirects: 0 });
    const headers = response.headers();

    expect(response.status()).toBe(status);
    expect(headers["cache-control"]?.toLowerCase().split(/,\s*/)).toEqual(
      expect.arrayContaining(["private", "no-store"]),
    );
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toBe(
      "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    );
    expect(headers["content-security-policy"]?.split("; ")).toEqual(
      expect.arrayContaining([
        "base-uri 'none'",
        "object-src 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        expect.stringMatching(/^script-src 'nonce-[A-Za-z0-9+/]{22,}={0,2}' 'strict-dynamic'$/),
      ]),
    );
    expect(headers["x-powered-by"]).toBeUndefined();
    expect(headers["strict-transport-security"]).toBeUndefined();

    for (const protocol of ["http", "https"]) {
      const forwarded = await request.get(path, { headers: { "x-forwarded-proto": protocol } });
      expect(forwarded.status()).toBe(status);
      expect(forwarded.headers()["strict-transport-security"]).toBe(
        protocol === "https" ? "max-age=63072000" : undefined,
      );
    }
  }
});

test("the reporting headers and CSP receiver use the same switch", async ({ request }) => {
  const headers = (await request.get("/en")).headers();
  const response = await request.post("/api/csp-report", {
    data: [],
    headers: { "content-type": "application/reports+json" },
  });
  if (!REPORT_ONLY_CSP.enabled) {
    expect(headers["reporting-endpoints"]).toBeUndefined();
    expect(headers["content-security-policy-report-only"]).toBeUndefined();
    expect(response.status()).toBe(404);

    return;
  }
  expect(headers["reporting-endpoints"]).toBe('csp="/api/csp-report"');
  expect(headers["content-security-policy-report-only"]).toContain("report-uri /api/csp-report");
  expect(headers["content-security-policy-report-only"]).toContain("report-to csp");
  expect(response.status()).toBe(204);
});
