import { z } from "zod";

const answeredSchema = z.object({
  error: z.object({ code: z.string().optional(), message: z.string().optional() }).catch({}),
  status: z.number(),
});

/**
 * The server's code and message behind a thrown better-auth client call, whose own `message` is
 * only the status code ("UNAUTHORIZED"). Null when the server never answered.
 */
export const authFailureOf = (thrown: Error) => {
  const answered = answeredSchema.safeParse(thrown).data;

  if (answered === undefined) {
    return null;
  }

  const { code, message } = answered.error;

  return { code, message: message === "" ? undefined : message };
};
