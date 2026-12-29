import { expect, test } from "@playwright/test";

test("the home page and missing routes send the security headers", async ({ request }) => {
  for (const [path, status] of [
    ["/", 200],
    ["/missing", 404],
  ] as const) {
    const response = await request.get(path);
    const headers = response.headers();

    expect(response.status()).toBe(status);
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
    expect(headers["content-security-policy"]?.split("; ")).toEqual(
      expect.arrayContaining([
        "base-uri 'none'",
        "object-src 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ]),
    );
    expect(headers["x-powered-by"]).toBeUndefined();
  }
});
