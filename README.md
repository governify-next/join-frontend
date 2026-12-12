# Governify Join Frontend

Next.js wizard for onboarding provider projects into Governify. The login-protected root page lists the current user's onboardings, most recently updated first. Unfinished onboardings can be resumed or deleted; completed onboardings link to their summary and show organization/dashboard buttons when enabled by their join-link result options. Publishing entries refresh automatically.

New onboardings start from `?joinLink=<id>`. Both saved progress and completed summaries open at `?onboarding=<id>`. Completed onboardings open the wizard's Review step with saved answers and enabled result outputs, without edit or publish actions. Deleting an unfinished onboarding removes saved progress and stops publishing at its next save; any resources already published remain in the ecosystem.

Each selected agreement returns a versioned onboarding definition. The wizard renders one main step per external integration and presents that module's requirement groups as progressive internal sub-steps. GitHub becomes `Connect → Repository → Project → Members`, omitting sub-steps not required by the selected agreement. It uses OAuth-first discovery: existing App installations return directly to Repository, while users without an installation are forwarded through installation automatically. The remaining guided fields include dependent resource selectors, single/multiple choices, text, validity, review, and provisioning progress. ZenHub uses explicit demo mocks. Join Backend publishes the completed Scope, Agreement collection and Agreement version, starts an immediate calculation and schedules hourly calculations.

The browser talks only to same-origin Next route handlers. Governify access and refresh tokens remain in secure HTTP-only cookies and external service URLs remain server-side. A rejected access token triggers one coordinated refresh and request retry; if the refresh token is no longer valid, Join clears the session and returns the user to login while preserving the onboarding URL.

The shared header shows the signed-in username and a Log out button on onboarding and join-link pages. Logout revokes the current refresh token through Authenticator, clears the Join session cookies, and returns to login. Local cookies are cleared even when Authenticator is unavailable.

## Local development

Copy `.env.example` to `.env.local`, ensure Authenticator and join-backend are running, then:

```bash
npm ci
npm run dev
```

The standalone join-backend default is `http://localhost:5907`. Open the frontend at `http://localhost:3000`.

To enable **Sign in with GitHub**, register `http://localhost:3000/api/auth/github/callback` in a GitHub OAuth app for sign-in. Set `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, and `GITHUB_OAUTH_REDIRECT_URI` for Authenticator, with the redirect URI set to the Join callback. Authenticator builds the authorization URL and exchanges the callback code. Project onboarding continues to use its existing GitHub App.
