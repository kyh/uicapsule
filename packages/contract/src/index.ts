import type {
  InferContractRouterInputs,
  InferContractRouterOutputs,
  RouterContractClient,
} from "@orpc/contract";

import { requestContract } from "./request/request-contract.ts";
import { userContract } from "./user/user-contract.ts";

/** The API's single source of truth: @repo/service implements it, clients type against it. */
export const contract = {
  request: requestContract,
  user: userContract,
};

type Contract = typeof contract;

export type ContractClient = RouterContractClient<Contract>;

export type RouterInputs = InferContractRouterInputs<Contract>;

/**
 * Every procedure's output, for a client that names one.
 *
 * @public
 */
export type RouterOutputs = InferContractRouterOutputs<Contract>;
