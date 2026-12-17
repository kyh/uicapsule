import { os, requireSession } from "../orpc.ts";
import { changeVisibility, listPublished, unpublish } from "./component-publish.ts";

const authed = os.component.use(requireSession);

export const componentRouter = {
  list: authed.list.handler(async ({ context }) => await listPublished(context.session.user)),

  setVisibility: authed.setVisibility.handler(
    async ({ context, input }) =>
      await changeVisibility(context.session.user, input.slug, input.visibility),
  ),

  unpublish: authed.unpublish.handler(
    async ({ context, input }) => await unpublish(context.session.user, input.slug),
  ),
};
