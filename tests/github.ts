import { mock } from "node:test";

// Preload only in disposable Next.js servers. Never contact the real OAuth provider.
const lag = Number(process.env.TEST_CLOCK_LAG_MS);
if (lag) mock.timers.enable({ apis: ["Date"], now: Date.now() - lag });

const localFetch = globalThis.fetch;
globalThis.fetch = async (input, init): Promise<Response> => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.hostname === "127.0.0.1") return localFetch(request);
  if (url.href === "https://github.com/login/oauth/access_token") {
    const body = new URLSearchParams(await request.text());
    const code = body.get("code");
    if (code !== "alex" && code !== "sam") throw new Error("Unexpected authorization code");

    return Response.json({
      access_token: code,
      scope: "user:email",
      token_type: "bearer",
    });
  }
  const token = request.headers.get("authorization");
  if (token !== "Bearer alex" && token !== "Bearer sam")
    throw new Error("Unexpected remote request");
  const alex = token === "Bearer alex";
  if (url.href === "https://api.github.com/user") {
    return Response.json({ email: null, id: alex ? 123 : 456, name: alex ? "Alex" : "Sam" });
  }
  if (url.href === "https://api.github.com/user/emails") {
    const email = alex
      ? "alexander.reallylongaddress.for.testing.reflow@example.com"
      : "sam@example.com";

    return Response.json([{ email, primary: true, verified: true }]);
  }

  throw new Error("Unexpected remote request");
};
