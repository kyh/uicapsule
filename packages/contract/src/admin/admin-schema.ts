import { z } from "zod";

/** Names one request issue on the repo by its number. */
export const requestIssueRefSchema = z.object({ number: z.number().int().positive() });
