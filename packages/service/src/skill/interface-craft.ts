import { z } from "zod";

import { readBody } from "../read-body.ts";

const MEMBERS_URL = "https://www.interfacecraft.dev/api/skills/members";
const TIMEOUT_MS = 10_000;
const BODY_LIMIT = 20 * 1024 * 1024;

/** A skill as its maker serves it to a member: its folder's files, text ones only. */
export interface MemberSkill {
  files: { path: string; text: string }[];
  name: string;
}

/** What asking a maker for a member's skills came to. `refused` is its answer to the token; `unavailable` is anything else that went wrong. */
export type MemberSkillsAnswer =
  | { kind: "refused"; reason: "membership" | "token" }
  | { kind: "skills"; skills: MemberSkill[] }
  | { kind: "unavailable"; reason: string };

const safePath = (path: string) =>
  !/[\p{Cc}\\:]/u.test(path) &&
  path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");

const answerSchema = z.object({
  skills: z.array(
    z.object({
      files: z.array(z.object({ content: z.base64(), path: z.string().max(512).refine(safePath) })),
      name: z.string().regex(/^[a-z0-9][a-z0-9-]*$/u),
    }),
  ),
});

const textOf = (content: string) => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.from(content, "base64"));
  } catch {
    return null;
  }
};

const skillsIn = (body: Buffer) => {
  const { skills } = answerSchema.parse(JSON.parse(body.toString("utf-8")));

  return skills.map<MemberSkill>(({ files, name }) => ({
    files: files.flatMap(({ content, path }) => {
      const text = textOf(content);

      return text === null ? [] : [{ path, text }];
    }),
    name,
  }));
};

/**
 * Asks Interface Craft for its members' skills with one member's own token: the request its
 * installer (`npx @interfacecraft/install`) makes, sent live each time and kept nowhere. Redirects
 * are refused, so the token goes to no other host.
 */
export const readInterfaceCraft = async (token: string, url = MEMBERS_URL) => {
  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${token}`,
        "user-agent": "uicapsule-mcp",
      },
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (response.status === 401 || response.status === 403) {
      return {
        kind: "refused",
        reason: response.status === 401 ? "token" : "membership",
      } satisfies MemberSkillsAnswer;
    }

    if (!response.ok) {
      return {
        kind: "unavailable",
        reason: `HTTP ${response.status}`,
      } satisfies MemberSkillsAnswer;
    }

    const body = await readBody(response, BODY_LIMIT);

    return (
      body === null
        ? { kind: "unavailable", reason: "an answer over the size limit" }
        : { kind: "skills", skills: skillsIn(body) }
    ) satisfies MemberSkillsAnswer;
  } catch (error) {
    return {
      kind: "unavailable",
      reason: error instanceof Error ? error.name : "unknown",
    } satisfies MemberSkillsAnswer;
  }
};
