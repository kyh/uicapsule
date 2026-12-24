import type { AuthContext } from "better-auth";
import { APIError } from "better-auth/api";
import { z } from "zod";

/** The one field of a user (or of an update to one) the lock reads. */
export const usernameFieldSchema = z.looseObject({ username: z.string().nullish() });

/**
 * Writes an `update-user` that claims a username, every field at once, only while the account has
 * none, as `claimUsername` does for a publish, and says whether it did. better-auth's own write
 * carries no condition and comes later, so this one takes its place: a claim that fails then saves
 * nothing. When another claim got in first, `lockUsername`, reading the account after, decides.
 */
export const claimUnsetUsername = async (
  adapter: Pick<AuthContext["adapter"], "updateMany">,
  userId: string,
  changes: z.infer<typeof usernameFieldSchema>,
) => {
  const claimed = await adapter.updateMany({
    model: "user",
    update: changes,
    where: [
      { field: "id", value: userId },
      { field: "username", value: null },
    ],
  });

  return claimed > 0;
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
