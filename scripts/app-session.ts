import { execFileSync } from "node:child_process";
import path from "node:path";

const deadline = () => AbortSignal.timeout(15_000);

/** What a failed response said, for an error that names the step that broke. */
export const describeResponse = async (response: Response) => {
  const body = await response.text().catch(() => "<unreadable body>");
  const trimmed = body.replaceAll(/\s+/gu, " ").trim();

  return `HTTP ${response.status} — ${trimmed.slice(0, 400) || "<empty body>"}`;
};

/** A fresh sign-in code for `email`, minted straight into the database. */
export const mintSignInCode = (email: string) =>
  execFileSync(
    process.execPath,
    ["--conditions=react-server", path.join(import.meta.dirname, "sign-in-code.ts"), email],
    { encoding: "utf-8" },
  ).trim();

interface SignInRequest {
  readonly baseUrl: string;
  readonly clientIp?: string;
  readonly email: string;
  readonly origin?: string;
}

/** Trades a fresh code for a session, as the sign-in form does. `origin` is the site it is sent from. */
export const signInWithCode = async ({
  baseUrl,
  clientIp,
  email,
  origin = baseUrl,
}: SignInRequest) => {
  const headers = new Headers({ "content-type": "application/json", origin });

  if (clientIp !== undefined) {
    headers.set("x-forwarded-for", clientIp);
  }

  return await fetch(`${baseUrl}/api/auth/sign-in/email-otp`, {
    body: JSON.stringify({ email, otp: mintSignInCode(email) }),
    headers,
    method: "POST",
    signal: deadline(),
  });
};

/** Signs `email` in by a code, signing it up on first use, and returns the session's cookie header. */
export const signIn = async (request: SignInRequest) => {
  const response = await signInWithCode(request);

  if (!response.ok) {
    throw new Error(
      `sign-in as ${request.email} failed: ${await describeResponse(response)}. ` +
        "Is the database up and pushed? (pnpm db:push)",
    );
  }

  const cookies = response.headers.getSetCookie();

  if (cookies.length === 0) {
    throw new Error("sign-in succeeded but set no session cookie");
  }

  return cookies.map((value) => value.split(";")[0]).join("; ");
};
