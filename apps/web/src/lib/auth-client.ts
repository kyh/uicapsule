import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { adminClient, emailOTPClient, usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [adminClient(), emailOTPClient(), usernameClient(), oauthProviderClient()],
});
