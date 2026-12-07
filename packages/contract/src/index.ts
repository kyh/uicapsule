import type {
  InferContractRouterInputs,
  InferContractRouterOutputs,
  RouterContractClient,
} from "@orpc/contract";

import { adminContract } from "./admin/admin-contract.ts";
import { referenceContract } from "./reference/reference-contract.ts";
import { componentContract } from "./component/component-contract.ts";
import { userContract } from "./user/user-contract.ts";

/** The API's single source of truth: @repo/service implements it, clients type against it. */
export const contract = {
  admin: adminContract,
  reference: referenceContract,
  component: componentContract,
  user: userContract,
};

type Contract = typeof contract;

export type ContractClient = RouterContractClient<Contract>;

/**
 * Every procedure's input, for a client that names one.
 *
 * @public
 */
export type RouterInputs = InferContractRouterInputs<Contract>;

/**
 * Every procedure's output, for a client that names one.
 *
 * @public
 */
export type RouterOutputs = InferContractRouterOutputs<Contract>;
