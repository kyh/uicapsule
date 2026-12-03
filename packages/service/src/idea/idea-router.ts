import { optionalSession, os, requireSession } from "../orpc.ts";
import {
  buildIdea,
  createIdea,
  getIdea,
  listIdeas,
  prepareIdea,
  removeIdea,
} from "./idea-service.ts";

const authed = os.idea.use(requireSession);
const anyone = os.idea.use(optionalSession);

export const ideaRouter = {
  build: authed.build.handler(
    async ({ context, input }) => await buildIdea(context.session.user, input.id),
  ),

  create: anyone.create.handler(
    async ({ context, input }) => await createIdea(context.session?.user ?? null, input),
  ),

  get: authed.get.handler(
    async ({ context, input }) => await getIdea(context.session.user, input.id),
  ),

  list: authed.list.handler(async ({ context }) => await listIdeas(context.session.user)),

  prepare: anyone.prepare.handler(
    async ({ context, input }) =>
      await prepareIdea(context.session?.user ?? null, input, context.headers),
  ),

  remove: authed.remove.handler(
    async ({ context, input }) => await removeIdea(context.session.user, input.id),
  ),
};
