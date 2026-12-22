import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { adminClient, emailOTPClient, usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * Every call returns its data or throws, so a TanStack mutation's `onError` sees every failure.
 * Read a failure with `authFailureOf` (`auth-failure.ts`), whose message is the server's.
 */
export const authClient = createAuthClient({
  fetchOptions: { throw: true },
  plugins: [adminClient(), emailOTPClient(), usernameClient(), oauthProviderClient()],
});
