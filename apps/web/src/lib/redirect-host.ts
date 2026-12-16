/** The host a consent sends the person back to, from the authorization request's `redirect_uri`, else null. */
export const redirectHostOf = (redirectUri: string | null) =>
  redirectUri === null || !URL.canParse(redirectUri) ? null : new URL(redirectUri).host;
