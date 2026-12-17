import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

const secure = process.env.NODE_ENV === "production";
export const githubSignInCookie = secure
  ? "__Host-governify_github_sign_in"
  : "governify_github_sign_in";
const lifetimeSeconds = 600;
const randomValue = /^[A-Za-z0-9_-]{43}$/;

const safeDestination = (value: unknown, baseUrl: URL) => {
  if (
    typeof value !== "string" ||
    value.length > 1500 ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\p{Cc}]/u.test(value)
  ) {
    return "/";
  }
  const url = new URL(value, baseUrl);
  const destination = `${url.pathname}${url.search}${url.hash}`;
  return url.origin === baseUrl.origin &&
    !url.pathname.startsWith("//") &&
    destination.length <= 1500
    ? destination
    : "/";
};

export function newGitHubSignIn(destination: unknown, callbackUrl: URL) {
  const verifier = randomBytes(32).toString("base64url");
  return {
    state: randomBytes(32).toString("base64url"),
    verifier,
    codeChallenge: createHash("sha256").update(verifier).digest("base64url"),
    destination: safeDestination(destination, callbackUrl),
    expiresAt: Date.now() + lifetimeSeconds * 1000,
  };
}

export function readGitHubSignIn(value: string | undefined, callbackUrl: URL) {
  if (!value) return null;
  try {
    const attempt = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    );
    if (
      typeof attempt.state !== "string" ||
      !randomValue.test(attempt.state) ||
      typeof attempt.verifier !== "string" ||
      !randomValue.test(attempt.verifier) ||
      !Number.isSafeInteger(attempt.expiresAt) ||
      attempt.expiresAt <= Date.now()
    )
      return null;
    return {
      state: attempt.state,
      verifier: attempt.verifier,
      destination: safeDestination(attempt.destination, callbackUrl),
    };
  } catch {
    return null;
  }
}

export const githubSignInRedirect = (location: URL | string) => {
  const response = new NextResponse(null, {
    status: 303,
    headers: {
      Location: location instanceof URL ? location.toString() : location,
    },
  });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
};

export function setGitHubSignInCookie(
  response: NextResponse,
  attempt?: ReturnType<typeof newGitHubSignIn>,
) {
  response.cookies.set(
    githubSignInCookie,
    attempt ? Buffer.from(JSON.stringify(attempt)).toString("base64url") : "",
    {
      path: "/",
      secure,
      httpOnly: true,
      sameSite: "lax",
      maxAge: attempt ? lifetimeSeconds : 0,
    },
  );
}

export function githubSignInError(
  callbackUrl: URL,
  reason: string,
  destination = "/",
) {
  const login = new URL("/login", callbackUrl);
  const query = new URLSearchParams({ oauth: reason });
  const safe = safeDestination(destination, callbackUrl);
  if (safe !== "/") query.set("next", safe);
  return githubSignInRedirect(`${login.pathname}?${query}`);
}
