import { z } from "zod";

/** Who may see a reference or a build: its owner alone, or everyone. */
export const visibilitySchema = z.enum(["private", "public"]);

export type Visibility = z.infer<typeof visibilitySchema>;
