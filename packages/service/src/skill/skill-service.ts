import "server-only";
import { SKILL_SOURCES } from "@repo/contract/user/skill-source-schema";
import type { SkillSourceId } from "@repo/contract/user/skill-source-schema";
import { ORPCError } from "@orpc/server";

import type { AccountHolder } from "../account/account-holder.ts";
import { readAnimationsDev } from "./animations-dev.ts";
import { readInterfaceCraft } from "./interface-craft.ts";
import type { MemberSkill } from "./maker.ts";
import { skillReader } from "./skill-reader.ts";
import type { SkillReader } from "./skill-reader.ts";
import { deleteSkillToken, keepSkillToken, skillTokens } from "./skill-store.ts";

export type SkillReaders = Readonly<Record<SkillSourceId, SkillReader>>;

const makers: SkillReaders = {
  "animations-dev": skillReader(async (token) => await readAnimationsDev(token)),
  "interface-craft": skillReader(async (token) => await readInterfaceCraft(token)),
};

/** Keeps a member's token once its maker has accepted it, and answers the names of the skills it opens. */
export const connectSkills = async (
  owner: AccountHolder,
  { source, token }: { source: SkillSourceId; token: string },
  readers: SkillReaders = makers,
) => {
  const { name } = SKILL_SOURCES[source];
  const answer = await readers[source].ask(token);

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
 * The members' skills an account's tokens open, asked of their makers once a day (`skillReader`),
 * so a membership that ended opens nothing by the next. A maker that refuses or doesn't answer adds none, and the rest are still served.
 */
export const memberSkills = async (owner: AccountHolder, readers: SkillReaders = makers) => {
  const tokens = await skillTokens(owner.id);

  const answers = await Promise.all(
    tokens.map(async ({ source, token }) => ({
      answer: await readers[source].read(token),
      source,
    })),
  );

  return answers.flatMap<MemberSkill>(({ answer, source }) => {
    if (answer.kind === "skills") {
      return answer.skills;
    }

    console.warn(`Serving no ${source} skills: ${answer.kind}, ${answer.reason}`);

    return [];
  });
};
