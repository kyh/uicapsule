import type { AuthContext } from "better-auth";
import { APIError } from "better-auth/api";
import { z } from "zod";

/** The one field of a user (or of an update to one) the lock reads. */
export const usernameFieldSchema = z.looseObject({ username: z.string().nullish() });

/**
 * Gives an account that has no username this one, in one conditional update, as `claimUsername` does
 * for a publish. better-auth's own write carries no condition, so an `update-user` claims first:
 * then `lockUsername`, reading the account after, refuses the request if another claim got in, and
 * no later claim can.
 */
export const claimUnsetUsername = async (
  adapter: Pick<AuthContext["adapter"], "updateMany">,
  userId: string,
  requested: string,
) => {
  await adapter.updateMany({
    model: "user",
    update: { username: requested },
    where: [
      { field: "id", value: userId },
      { field: "username", value: null },
    ],
  });
};

/**
 * Refuses an `update-user` that would change a username already set. A username names every
 * `/u/<username>` URL and preview link the account publishes, and nothing redirects an old one, so
 * it is set once (the first claim passes) and never renamed. Clearing one is refused even while none
 * is set, since a claim could land before the clear is written.
 */
export const lockUsername = (
  requested: string | null | undefined,
  held: string | null | undefined,
) => {
  const unset = held === undefined || held === null || held === "";

  if (requested === undefined || (requested !== null && unset)) {
    return;
  }

  if (requested === null || requested !== held) {
    throw APIError.from("FORBIDDEN", {
      code: "USERNAME_LOCKED",
      message: "Your username is set and can't be changed: your component links use it.",
    });
  }
};
