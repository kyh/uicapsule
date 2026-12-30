import "server-only";
import { SKILL_SOURCES } from "@repo/contract/user/skill-source-schema";
import type { SkillSourceId } from "@repo/contract/user/skill-source-schema";
import { ORPCError } from "@orpc/server";

import type { AccountHolder } from "../account/account-holder.ts";
import { readAnimationsDev } from "./animations-dev.ts";
import { readInterfaceCraft } from "./interface-craft.ts";
import type { MemberSkill, MemberSkillsAnswer } from "./maker.ts";
import { deleteSkillToken, keepSkillToken, skillTokens } from "./skill-store.ts";

/** Asks a maker for the skills one member's token opens. */
type ReadSkills = (token: string) => Promise<MemberSkillsAnswer>;

export type SkillReaders = Readonly<Record<SkillSourceId, ReadSkills>>;

const makers: SkillReaders = {
  "animations-dev": async (token) => await readAnimationsDev(token),
  "interface-craft": async (token) => await readInterfaceCraft(token),
};

/** Keeps a member's token once its maker has accepted it, and answers the names of the skills it opens. */
export const connectSkills = async (
  owner: AccountHolder,
  { source, token }: { source: SkillSourceId; token: string },
  readers: SkillReaders = makers,
) => {
  const { name } = SKILL_SOURCES[source];
  const answer = await readers[source](token);

  if (answer.kind === "refused") {
    throw new ORPCError("BAD_REQUEST", {
      message:
        answer.reason === "token"
          ? `${name} didn't accept that token. Get a fresh one and paste it again.`
          : `${name} couldn't confirm your membership. Check it there, then try again.`,
    });
  }

  if (answer.kind === "unavailable") {
    console.warn(`Reading ${source} skills failed: ${answer.reason}`);

    throw new ORPCError("SERVICE_UNAVAILABLE", {
      message: `${name} didn't answer. Try again in a minute.`,
    });
  }

  await keepSkillToken(owner.id, source, token);

  return { skills: answer.skills.map((skill) => skill.name), source };
};

/** Forgets a maker's token. */
export const disconnectSkills = async (owner: AccountHolder, source: SkillSourceId) => {
  if (!(await deleteSkillToken(owner.id, source))) {
    throw new ORPCError("NOT_FOUND", {
      message: `${SKILL_SOURCES[source].name} isn't connected to your account`,
    });
  }

  return { source };
};

/**
 * The members' skills an account's tokens open, asked of their makers now, so a membership that ended
 * opens nothing. A maker that refuses or doesn't answer adds none, and the rest are still served.
 */
export const memberSkills = async (owner: AccountHolder, readers: SkillReaders = makers) => {
  const tokens = await skillTokens(owner.id);

  const answers = await Promise.all(
    tokens.map(async ({ source, token }) => ({ answer: await readers[source](token), source })),
  );

  return answers.flatMap<MemberSkill>(({ answer, source }) => {
    if (answer.kind === "skills") {
      return answer.skills;
    }

    console.warn(`Serving no ${source} skills: ${answer.kind}, ${answer.reason}`);

    return [];
  });
};
