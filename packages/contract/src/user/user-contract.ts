import { type } from "@orpc/contract";

import { protectedBase } from "../base.ts";
import { connectSkillsSchema, disconnectSkillsSchema } from "./skill-source-schema.ts";
import type { SkillSourceId } from "./skill-source-schema.ts";
import { revokeAppSchema } from "./user-schema.ts";

/** better-auth's session user as `auth.api.getSession` returns it with this app's options (the
 * username and admin plugins, no additional fields). */
interface SessionUser {
  createdAt: Date;
  email: string;
  emailVerified: boolean;
  id: string;
  image?: string | null | undefined;
  name: string;
  role?: string | null | undefined;
  updatedAt: Date;
  username?: string | null | undefined;
}

/** An app, such as an AI agent, the account allowed to act for it over MCP. */
export interface ConnectedApp {
  clientId: string;
  grantedAt: Date | null;
  icon: string | null;
  name: string | null;
  scopes: string[];
  uri: string | null;
}

/** A maker whose members' skills the account's agents get, by the token the account gave. */
export interface ConnectedSkills {
  connectedAt: Date;
  source: SkillSourceId;
}

/** What the settings page shows: the account's handle, its agent builds, its apps and its members' skills. */
export interface Account {
  apps: ConnectedApp[];
  builds: { left: number; perMonth: number; resetsAt: Date };
  skills: ConnectedSkills[];
  username: string | null;
}

export const userContract = {
  /** The signed-in account's settings. */
  account: protectedBase.output(type<Account>()),
  /** Checks a token with the maker that gave it and keeps it, replacing an earlier one. Answers the skills it opens. */
  connectSkills: protectedBase
    .input(connectSkillsSchema)
    .output(type<{ skills: string[]; source: SkillSourceId }>()),
  /** Forgets a maker's token, so its skills leave every MCP call after this one. */
  disconnectSkills: protectedBase
    .input(disconnectSkillsSchema)
    .output(type<{ source: SkillSourceId }>()),
  me: protectedBase.output(type<SessionUser>()),
  /** Withdraws an app's access: its consent, its refresh tokens, and every MCP call after this one. */
  revokeApp: protectedBase.input(revokeAppSchema).output(type<{ clientId: string }>()),
};
