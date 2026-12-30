import { mock } from "node:test";
import { signJWT } from "better-auth/crypto";

// Preload only in disposable Next.js servers. Never contact a real OAuth provider.
const lag = Number(process.env.TEST_CLOCK_LAG_MS);
if (lag) mock.timers.enable({ apis: ["Date"], now: Date.now() - lag });

const alexEmail = "alexander.reallylongaddress.for.testing.reflow@example.com";
const localFetch = globalThis.fetch;
globalThis.fetch = async (input, init): Promise<Response> => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.hostname === "127.0.0.1") return localFetch(request);
  if (url.href === "https://oauth2.googleapis.com/token") {
    const body = new URLSearchParams(await request.text());
    const code = body.get("code");
    if (
      !code ||
      !["alex", "sam", "sam-unverified", "changed", "new"].includes(code) ||
      body.get("client_id") !== "synthetic-google" ||
      !body.get("code_verifier")
    ) {
      throw new Error("Unexpected Google authorization request");
    }
    const identity = code === "sam-unverified" ? "sam" : code;
    const profile = {
      aud: "synthetic-google",
      email: identity === "alex" ? alexEmail : `${identity}@example.com`,
      email_verified: code !== "sam-unverified",
      iss: "https://accounts.google.com",
      name: identity === "sam" ? "Google Sam" : "Google Alex",
      sub: identity === "changed" ? "alex" : identity,
    };

    return Response.json({
      access_token: "synthetic-google-token",
      id_token: await signJWT(profile, "synthetic-test-signature"),
      scope: "openid email profile",
      token_type: "Bearer",
    });
  }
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
    const email = alex ? alexEmail : "sam@example.com";

    return Response.json([{ email, primary: true, verified: true }]);
  }

  throw new Error("Unexpected remote request");
};
