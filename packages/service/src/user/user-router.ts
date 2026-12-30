import { os, requireSession } from "../orpc.ts";
import { connectSkills, disconnectSkills } from "../skill/skill-service.ts";
import { getAccount, revokeApp } from "./account-service.ts";

const authed = os.user.use(requireSession);

export const userRouter = {
  account: authed.account.handler(async ({ context }) => await getAccount(context.session.user)),
  connectSkills: authed.connectSkills.handler(
    async ({ context, input }) => await connectSkills(context.session.user, input),
  ),
  disconnectSkills: authed.disconnectSkills.handler(
    async ({ context, input }) => await disconnectSkills(context.session.user, input.source),
  ),
  me: authed.me.handler(({ context }) => context.session.user),
  revokeApp: authed.revokeApp.handler(
    async ({ context, input }) => await revokeApp(context.session.user, input.clientId),
  ),
};
