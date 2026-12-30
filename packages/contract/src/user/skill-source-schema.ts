import { z } from "zod";

/** The makers whose members' skills `/mcp` can serve to a member, by the token the maker gave them. */
export const SKILL_SOURCES = {
  "animations-dev": {
    author: "Emil Kowalski",
    name: "animations.dev",
    tokenUrl: "https://animations.dev",
  },
  "interface-craft": {
    author: "Josh Puckett",
    name: "Interface Craft",
    tokenUrl: "https://www.interfacecraft.dev/library/interface-craft-skills",
  },
} as const;

export const skillSourceSchema = z.enum(["animations-dev", "interface-craft"]);

export type SkillSourceId = z.infer<typeof skillSourceSchema>;

const TOKEN_FLAG = /--token[=\s]+(?<token>\S+)/u;

const tokenIn = (pasted: string) =>
  (TOKEN_FLAG.exec(pasted)?.groups?.token ?? pasted).trim().replaceAll(/^["']|["']$/gu, "");

export const connectSkillsSchema = z.object({
  source: skillSourceSchema,
  token: z
    .string()
    .max(4096)
    .transform(tokenIn)
    .pipe(z.string().regex(/^[\u0021-\u007E]+$/u, "That doesn't look like a token")),
});

export const disconnectSkillsSchema = z.object({ source: skillSourceSchema });
