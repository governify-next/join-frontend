import { env } from "@/lib/config";
import {
  githubSignInError,
  githubSignInRedirect,
  newGitHubSignIn,
  setGitHubSignInCookie,
} from "@/lib/github-sign-in";

export async function POST(request: Request) {
  const callbackUrl = new URL("/api/auth/github/callback", request.url);
  const form = await request.formData().catch(() => null);
  const attempt = newGitHubSignIn(form?.get("returnTo"), callbackUrl);

  try {
    const upstream = await fetch(
      `${env.AUTHENTICATOR_SERVICE_URL}/api/v1/users/github/login`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: attempt.state,
          codeChallenge: attempt.codeChallenge,
        }),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      },
    );
    const body = await upstream.json().catch(() => null);
    const loginUrl =
      typeof body?.data?.loginUrl === "string"
        ? new URL(body.data.loginUrl)
        : null;
    if (
      !upstream.ok ||
      !loginUrl ||
      loginUrl.origin !== "https://github.com" ||
      loginUrl.pathname !== "/login/oauth/authorize"
    ) {
      throw new Error("GitHub sign-in is unavailable");
    }

    const response = githubSignInRedirect(loginUrl);
    setGitHubSignInCookie(response, attempt);
    return response;
  } catch {
    const response = githubSignInError(
      callbackUrl,
      "failed",
      attempt.destination,
    );
    setGitHubSignInCookie(response);
    return response;
  }
}
