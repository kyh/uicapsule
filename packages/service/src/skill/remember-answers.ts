import { createHash } from "node:crypto";

import type { MemberSkillsAnswer, ReadSkills } from "./maker.ts";

const REMEMBERED_MS = 5 * 60 * 1000;
const MOST_REMEMBERED = 50;

/**
 * Asks a maker once per token every five minutes, so an agent opening a skill's files one by one
 * waits for the first alone. The skills stay in this server's memory, under the token that opened
 * them, since members of one maker may own different ones. Only skills are remembered: a refusal or
 * a failure is asked again.
 */
export const rememberAnswers = (read: ReadSkills) => {
  const remembered = new Map<string, { answer: Promise<MemberSkillsAnswer>; until: number }>();

  const makeRoom = () => {
    for (const [key, { until }] of remembered) {
      if (until <= Date.now() || remembered.size >= MOST_REMEMBERED) {
        remembered.delete(key);
      }
    }
  };

  return async (token: string) => {
    const key = createHash("sha256").update(token).digest("base64url");
    const known = remembered.get(key);

    if (known && Date.now() < known.until) {
      return await known.answer;
    }

    makeRoom();

    const asked = { answer: read(token), until: Date.now() + REMEMBERED_MS };
    remembered.set(key, asked);

    const answer = await asked.answer;

    if (answer.kind !== "skills" && remembered.get(key) === asked) {
      remembered.delete(key);
    }

    return answer;
  };
};
