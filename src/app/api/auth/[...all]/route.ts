import { toNextJsHandler } from "better-auth/next-js";

const sessionCheck = "GET /api/auth/get-session";
const routes = new Set([
  sessionCheck,
  "POST /api/auth/get-session",
  "POST /api/auth/sign-in/social",
  "POST /api/auth/sign-out",
]);

export const { GET, POST } = toNextJsHandler(async (request: Request): Promise<Response> => {
  const route = `${request.method} ${new URL(request.url).pathname}`;
  const { auth, handleOAuthCallback } = await import("@/lib/auth");
  const { socialProviders } = await auth.$context;
  if (socialProviders.some(({ id }) => route === `GET /api/auth/callback/${id}`)) {
    return handleOAuthCallback(request);
  }
  const linking = route === "POST /api/auth/link-social" && socialProviders.length > 1;
  if (!linking && !routes.has(route)) return new Response(null, { status: 404 });

  const response = await auth.handler(request);
  // A delayed GET for a revoked session would otherwise clear a newer login.
  if (route === sessionCheck) response.headers.delete("set-cookie");

  return response;
});
