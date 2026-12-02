import { APIError } from "better-auth/api";
import { z } from "zod";

/** The one field of a user (or of an update to one) the lock reads. */
export const usernameFieldSchema = z.looseObject({ username: z.string().nullish() });

/**
 * Refuses an `update-user` that would change a username already set. A username names every
 * `/u/<username>` URL and preview link the account publishes, and nothing redirects an old one, so
 * it is set once (the first claim passes) and never renamed.
 */
export const lockUsername = (
  requested: string | null | undefined,
  held: string | null | undefined,
) => {
  if (requested === undefined || held === undefined || held === null || held === "") {
    return;
  }

  if (requested !== held) {
    throw APIError.from("FORBIDDEN", {
      code: "USERNAME_LOCKED",
      message: "Your username is set and can't be changed: your component links use it.",
    });
  }
};
