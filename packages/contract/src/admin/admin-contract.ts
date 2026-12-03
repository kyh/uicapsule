import { type } from "@orpc/contract";

import { protectedBase } from "../base.ts";
import type { OwnComponent } from "../component/component-contract.ts";

/** Admin only. */
export const adminContract = {
  /** Every account's content components, newest first, private ones with their keyed preview link. */
  components: protectedBase.output(type<OwnComponent[]>()),
};
