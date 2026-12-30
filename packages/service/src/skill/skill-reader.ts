import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { getCache } from "@vercel/functions";
import { z } from "zod";

import { memberSkillSchema } from "./maker.ts";
import type { MemberSkill, MemberSkillsAnswer } from "./maker.ts";
import { openToken, sealToken } from "./sealed-token.ts";

const KEPT_SECONDS = 24 * 60 * 60;
const SEALED_AS = "member-skills";

const entrySchema = z.string().nullable();

const keyOf = (token: string) => createHash("sha256").update(token).digest("base64url");

const keep = async (token: string, skills: MemberSkill[]) => {
  const packed = gzipSync(JSON.stringify(skills)).toString("base64");

  try {
    await getCache({ namespace: SEALED_AS }).set(
      keyOf(token),
      sealToken(packed, SEALED_AS, token),
      { name: SEALED_AS, ttl: KEPT_SECONDS },
    );
  } catch (error) {
    console.warn("Keeping member skills failed", error);
  }
};

const kept = async (token: string) => {
  try {
    const sealed = entrySchema.parse(await getCache({ namespace: SEALED_AS }).get(keyOf(token)));
    const packed = sealed === null ? null : openToken(sealed, SEALED_AS, token);

    if (packed === null) {
      return null;
    }

    const json = gunzipSync(Buffer.from(packed, "base64")).toString("utf-8");

    return z.array(memberSkillSchema).parse(JSON.parse(json));
  } catch (error) {
    console.warn("Reading kept member skills failed", error);

    return null;
  }
};

/**
 * One maker's skills for a member. `ask` asks the maker now. `read` answers from the copy kept for a
 * day and asks only without one. The copy is kept per token, since members of one maker may own
 * different skills, and sealed under that token: once an account's token is deleted, nothing we hold
 * opens it. A refusal or a failure is never kept.
 */
export const skillReader = (askMaker: (token: string) => Promise<MemberSkillsAnswer>) => {
  const ask = async (token: string) => {
    const answer = await askMaker(token);

    if (answer.kind === "skills") {
      await keep(token, answer.skills);
    }

    return answer;
  };

  const read = async (token: string) => {
    const skills = await kept(token);

    return skills === null
      ? await ask(token)
      : ({ kind: "skills", skills } satisfies MemberSkillsAnswer);
  };

  return { ask, read };
};

export type SkillReader = ReturnType<typeof skillReader>;
