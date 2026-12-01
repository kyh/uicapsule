import { type } from "@orpc/contract";

import { protectedBase } from "../base.ts";

/** better-auth's session user as `auth.api.getSession` returns it with this app's options (the
 * username plugin, no additional fields). */
interface SessionUser {
  createdAt: Date;
  email: string;
  emailVerified: boolean;
  id: string;
  image?: string | null | undefined;
  name: string;
  updatedAt: Date;
  username?: string | null | undefined;
}

export const userContract = {
  me: protectedBase.output(type<SessionUser>()),
};
