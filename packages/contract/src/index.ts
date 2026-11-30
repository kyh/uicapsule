import type {
  InferContractRouterInputs,
  InferContractRouterOutputs,
  RouterContractClient,
} from "@orpc/contract";

import { adminContract } from "./admin/admin-contract";
import { captureContract } from "./capture/capture-contract";
import { componentContract } from "./component/component-contract";
import { userContract } from "./user/user-contract";

/** The API's single source of truth: @repo/service implements it, clients type against it. */
export const contract = {
  admin: adminContract,
  capture: captureContract,
  component: componentContract,
  user: userContract,
};

export type Contract = typeof contract;

export type ContractClient = RouterContractClient<Contract>;

export type RouterInputs = InferContractRouterInputs<Contract>;

export type RouterOutputs = InferContractRouterOutputs<Contract>;
