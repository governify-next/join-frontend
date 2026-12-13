import type { NextRequest } from "next/server";
import { env } from "@/lib/config";
import {
  githubSignInCookie,
  githubSignInError,
  githubSignInRedirect,
  readGitHubSignIn,
  setGitHubSignInCookie,
} from "@/lib/github-sign-in";
import { setSessionResponseCookies } from "@/lib/session";

export async function GET(request: NextRequest) {
  const callbackUrl = new URL("/api/auth/github/callback", request.url);
  const attempt = readGitHubSignIn(
    request.cookies.get(githubSignInCookie)?.value,
    callbackUrl,
  );
  const params = request.nextUrl.searchParams;
  const fail = (reason: string, destination = attempt?.destination || "/") => {
    const response = githubSignInError(callbackUrl, reason, destination);
    setGitHubSignInCookie(response);
    return response;
  };

  if (!attempt || params.get("state") !== attempt.state) return fail("failed");
  if (params.get("error")) {
    return fail(
      params.get("error") === "access_denied" ? "cancelled" : "failed",
    );
  }
  const code = params.get("code");
  if (!code || code.length > 512) return fail("failed");

  try {
    const upstream = await fetch(
      `${env.AUTHENTICATOR_SERVICE_URL}/api/v1/users/github/callback`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, verifier: attempt.verifier }),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
      },
    );
    const body = await upstream.json().catch(() => null);
    if (body?.appCode === "GITHUB_VERIFIED_EMAIL_REQUIRED")
      return fail("email-required");

    const tokens = body?.data;
    if (
      !upstream.ok ||
      typeof tokens?.token !== "string" ||
      typeof tokens?.refreshToken !== "string"
    ) {
      return fail("failed");
    }

    const response = githubSignInRedirect(attempt.destination);
    setSessionResponseCookies(response, tokens);
    setGitHubSignInCookie(response);
    return response;
  } catch {
    return fail("failed");
  }
}
