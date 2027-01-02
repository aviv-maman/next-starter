import { expect } from "@playwright/test";
import { test } from "../fixture.ts";

test("each home and 404 response authorizes its own scripts", async ({ page }) => {
  const seen = new Set<string>();
  for (const path of [
    "/en",
    "/en/missing",
    "/en",
    "/missing.txt",
    "/api/missing",
    "/_next/missing",
  ]) {
    const response = await page.goto(path);
    await expect(page).toHaveURL(path);
    const policies = await response?.headerValues("content-security-policy");
    expect(policies).toHaveLength(1);
    const nonces = await page.evaluate(() =>
      Array.from(document.scripts, (script) => script.nonce),
    );
    const [nonce] = nonces;
    if (!nonce) throw new Error(`Missing script nonce on ${path}`);
    expect(new Set(nonces)).toEqual(new Set([nonce]));
    expect(seen.has(nonce)).toBe(false);
    seen.add(nonce);
    expect(policies?.[0]).toContain(`'nonce-${nonce}'`);
  }
});

test("only inline scripts with the response nonce run during HTML parsing", async ({
  page,
  request,
}) => {
  const response = await request.get("/en");
  const nonce = response.headers()["content-security-policy"]?.match(/'nonce-([^']+)'/)?.[1];
  if (!nonce) throw new Error("Missing policy nonce");

  // Keep the real headers. strict-dynamic treats scripts added after parsing differently.
  await page.route("/en", (route) =>
    route.fulfill({
      body: `<script nonce="${nonce}">document.title = "allowed"</script>
        <script>document.title = "unexpected"</script>`,
      response,
    }),
  );
  await page.goto("/en");
  await expect(page).toHaveTitle("allowed");
});
