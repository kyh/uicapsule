import { ORPCError } from "@orpc/server";

/** The signed-in account a call acts for, from a session or an MCP access token. */
export interface AccountHolder {
  id: string;
  role?: string | null | undefined;
  username?: string | null | undefined;
}

/** An account that has picked its username, which every URL it publishes names. */
export type WithUsername<T extends AccountHolder> = T & { username: string };

export const hasUsername = <T extends AccountHolder>(account: T): account is WithUsername<T> =>
  typeof account.username === "string" && account.username !== "";

export const isAdmin = (account: AccountHolder) => account.role === "admin";

/** The account's username, which its components live under; refused until one is picked. */
export const requireUsername = (account: AccountHolder) => {
  if (!hasUsername(account)) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message: "Pick a username first: it is the /u/<username> your components live under",
    });
  }

  return account.username;
};
