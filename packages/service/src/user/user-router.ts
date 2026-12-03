import { os, requireSession } from "../orpc.ts";
import { getAccount, revokeApp } from "./account-service.ts";

const authed = os.user.use(requireSession);

export const userRouter = {
  account: authed.account.handler(async ({ context }) => await getAccount(context.session.user)),
  me: authed.me.handler(({ context }) => context.session.user),
  revokeApp: authed.revokeApp.handler(
    async ({ context, input }) => await revokeApp(context.session.user, input.clientId),
  ),
};
