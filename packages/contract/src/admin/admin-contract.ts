import { type } from "@orpc/contract";

import { protectedBase } from "../base.ts";
import type { OwnComponent } from "../component/component-contract.ts";
import type { RequestIssue } from "../reference/reference-contract.ts";
import { requestIssueRefSchema } from "./admin-schema.ts";

/** Admin only. */
export const adminContract = {
  /** Closes an open request issue as not planned; reopening it on GitHub brings it back. */
  archive: protectedBase.input(requestIssueRefSchema),
  /** Every account's content components, newest first, private ones with their keyed preview link. */
  components: protectedBase.output(type<OwnComponent[]>()),
  /** The repo's open `request` issues, newest first: who filed each and how far the agent has taken it. */
  requests: protectedBase.output(type<RequestIssue[]>()),
  /** Labels an open request issue `ready`, which starts the UICapsule agent's build into a pull request. */
  markReady: protectedBase.input(requestIssueRefSchema),
};
