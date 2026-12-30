import { z } from "zod";

import { readBody } from "../read-body.ts";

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

/** Asks a maker for the skills one member's token opens. */
export type ReadSkills = (token: string) => Promise<MemberSkillsAnswer>;

const safePath = (path: string) =>
  !/[\p{Cc}\\:]/u.test(path) &&
  path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");

export const skillNameSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/u);

export const filePathSchema = z.string().max(512).refine(safePath);

/** A base64 file as the one text file it is, or none when it holds anything else, such as an image. */
export const textFile = (path: string, content: string) => {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.from(content, "base64"));

    return [{ path, text }];
  } catch {
    return [];
  }
};

/**
 * Asks a maker for its members' skills with one member's own token: the request its installer makes,
 * and never written down. Redirects are refused, so the token goes to no other host.
 */
export const askMaker = async (
  url: string,
  token: string,
  skillsSchema: z.ZodType<MemberSkill[]>,
) => {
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
        : { kind: "skills", skills: skillsSchema.parse(JSON.parse(body.toString("utf-8"))) }
    ) satisfies MemberSkillsAnswer;
  } catch (error) {
    return {
      kind: "unavailable",
      reason: error instanceof Error ? error.name : "unknown",
    } satisfies MemberSkillsAnswer;
  }
};
