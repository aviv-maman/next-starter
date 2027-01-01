import { toNextJsHandler } from "better-auth/next-js";

const sessionCheck = "GET /api/auth/get-session";
const routes = new Set([sessionCheck, "POST /api/auth/get-session", "POST /api/auth/sign-out"]);

export const { GET, POST } = toNextJsHandler(async (request: Request): Promise<Response> => {
  const route = `${request.method} ${new URL(request.url).pathname}`;
  const { auth, emailChangesEnabled, emailSignInEnabled, handleSignIn } = await import(
    "@/lib/auth"
  );
  const { socialProviders } = await auth.$context;
  const provider = socialProviders.find(({ id }) => route === `GET /api/auth/callback/${id}`);
  if (provider) return handleSignIn(request, { method: "oauth", provider: provider.name });
  if (emailSignInEnabled && route === "POST /api/auth/sign-in/email-otp")
    return handleSignIn(request, { method: "email-otp" });
  const emailRoute =
    emailSignInEnabled &&
    (route === "POST /api/auth/email-otp/send-verification-otp" ||
      route === "POST /api/auth/email-otp/verify-email");
  const change =
    emailChangesEnabled &&
    (route === "POST /api/auth/email-otp/request-email-change" ||
      route === "POST /api/auth/email-otp/change-email");
  const social =
    socialProviders.length > 0 &&
    (route === "POST /api/auth/sign-in/social" ||
      (route === "POST /api/auth/link-social" &&
        (emailSignInEnabled || socialProviders.length > 1)));
  if (!social && !emailRoute && !change && !routes.has(route))
    return new Response(null, { status: 404 });

  const response = await auth.handler(request);
  // A delayed GET for a revoked session would otherwise clear a newer login.
  if (route === sessionCheck) response.headers.delete("set-cookie");

  return response;
});
