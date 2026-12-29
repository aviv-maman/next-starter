import { toNextJsHandler } from "better-auth/next-js";

const githubCallback = "GET /api/auth/callback/github";
const sessionCheck = "GET /api/auth/get-session";
const routes = new Set([
  githubCallback,
  sessionCheck,
  "POST /api/auth/get-session",
  "POST /api/auth/sign-in/social",
  "POST /api/auth/sign-out",
]);

export const { GET, POST } = toNextJsHandler(async (request: Request): Promise<Response> => {
  const route = `${request.method} ${new URL(request.url).pathname}`;
  if (!routes.has(route)) return new Response(null, { status: 404 });

  const { auth, handleGitHubCallback } = await import("@/lib/auth");
  if (route === githubCallback) return handleGitHubCallback(request);
  const response = await auth.handler(request);
  // A delayed GET for a revoked session would otherwise clear a newer login.
  if (route === sessionCheck) response.headers.delete("set-cookie");

  return response;
});
