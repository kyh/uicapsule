/**
 * How a sign-in page opens: on Claude alone when Claude's connector dialog sent the person here with
 * `idp_hint=claude` and the app has a Claude client, else on every way in. The hint is a request, not
 * proof, so it only picks the page; the permission screen still names the client asking.
 */
export const signInEntryOf = (search: string, claude: boolean) =>
  claude && new URLSearchParams(search).get("idp_hint") === "claude" ? "claude" : "email";

/** The line to show when a provider sent the person back without signing them in, else null. */
export const signInFailureOf = (search: string) => {
  const error = new URLSearchParams(search).get("error");

  if (error === null) {
    return null;
  }

  return error === "access_denied"
    ? "That sign-in didn't go through. Try again, or use a different login."
    : "Signing in didn't finish. Try again, or use a different login.";
};
