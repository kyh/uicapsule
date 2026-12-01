import { os, requireSession } from "../orpc.ts";
import {
  changeVisibility,
  createUploads,
  listPublished,
  publishBuild,
  startBuild,
  submitComponent,
  unpublish,
} from "./component-publish.ts";

const authed = os.component.use(requireSession);

export const componentRouter = {
  createUpload: authed.createUpload.handler(
    async ({ context, input }) => await createUploads(context.session.user, input),
  ),

  list: authed.list.handler(async ({ context }) => await listPublished(context.session.user)),

  prepare: authed.prepare.handler(
    async ({ context, input }) => await startBuild(context.session.user, input.slug),
  ),

  publish: authed.publish.handler(
    async ({ context, input }) => await publishBuild(context.session.user, input),
  ),

  setVisibility: authed.setVisibility.handler(async ({ context, input }) => {
    const changed = await changeVisibility(context.session.user, input.slug, input.visibility);
    context.featuredChanged();

    return changed;
  }),

  submit: authed.submit.handler(
    async ({ context, input }) => await submitComponent(context.session.user, input.slug),
  ),

  unpublish: authed.unpublish.handler(async ({ context, input }) => {
    const removed = await unpublish(context.session.user, input.slug);
    context.featuredChanged();

    return removed;
  }),
};
