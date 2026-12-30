import { z } from "zod";

import { frontmatterField, inSkillOrder, skillMimeType } from "#/lib/references/skill-files.ts";

import type { Skill } from "./mcp-skills.ts";

/**
 * A maker's skills as `/mcp` serves them. One without a SKILL.md that describes it can't be listed,
 * so it is left out.
 */
export const servableSkills = (
  skills: readonly { files: { path: string; text: string }[]; name: string }[],
) =>
  skills.flatMap<Skill>(({ files, name }) => {
    const main = files.find((file) => file.path === "SKILL.md");
    const description = main ? frontmatterField(main.text, "description") : null;

    if (description === null) {
      console.warn(`Left out the member skill ${name}: no description`);

      return [];
    }

    return [
      {
        description,
        files: inSkillOrder(files).map((file) => ({
          mimeType: skillMimeType(file.path) ?? "text/plain",
          path: file.path,
          text: file.text,
        })),
        name,
      },
    ];
  });

/**
 * The skills one account is served, one per name since the name is the address: a member's own takes
 * the place of the repo's (animations.dev's `animate` is the full version of the free one), and of
 * two makers' the one connected first stays.
 */
export const withMemberSkills = (repo: readonly Skill[], own: readonly Skill[]) => {
  const names = new Set<string>();

  return [...own, ...repo].filter(({ name }) => {
    const free = !names.has(name);
    names.add(name);

    return free;
  });
};

const skillRequest = z.union([
  z.object({ method: z.enum(["resources/list", "skills/list"]) }),
  z.object({
    method: z.enum(["resources/read", "skills/get"]),
    params: z.object({
      uri: z.templateLiteral(["skill://", z.string()]),
    }),
  }),
]);

/** Whether a request lists skills or opens one: only then are the makers asked for the account's own. */
export const asksForSkills = async (request: Request) => {
  if (request.method !== "POST") {
    return false;
  }

  const body: unknown = await request
    .clone()
    .json()
    .catch(() => null);

  return (Array.isArray(body) ? body : [body]).some(
    (message) => skillRequest.safeParse(message).success,
  );
};
