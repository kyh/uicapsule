import { z } from "zod";

import { frontmatterField, inSkillOrder, skillMimeType } from "#/lib/content/skill-files.ts";

import { REPO_SKILLS } from "./mcp-skills.ts";
import type { Skill } from "./mcp-skills.ts";

const repoSkills = new Set<string>(REPO_SKILLS);

/**
 * A maker's skills as `/mcp` serves them beside the repo's. One without a SKILL.md that names and
 * describes it can't be listed, and one named like a repo skill would take its address: both are
 * left out.
 */
export const servableSkills = (
  skills: readonly { files: { path: string; text: string }[]; name: string }[],
) =>
  skills.flatMap<Skill>(({ files, name }) => {
    const main = files.find((file) => file.path === "SKILL.md");
    const description = main ? frontmatterField(main.text, "description") : null;

    if (description === null || repoSkills.has(name)) {
      console.warn(`Left out the member skill ${name}: no description, or a repo skill's name`);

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

const skillRequest = z.union([
  z.object({ method: z.enum(["resources/list", "skills/list"]) }),
  z.object({
    method: z.enum(["resources/read", "skills/get"]),
    params: z.object({
      uri: z.templateLiteral(["skill://", z.string()]).refine((uri) => {
        const [name = ""] = uri.slice("skill://".length).split("/");

        return !repoSkills.has(name);
      }),
    }),
  }),
]);

/** Whether a request lists skills or opens one that isn't the repo's: only then are the makers asked for the account's own. */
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
