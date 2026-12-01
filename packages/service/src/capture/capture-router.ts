import { optionalSession, os, requireSession } from "../orpc.ts";
import {
  buildCapture,
  createCapture,
  getCapture,
  listCaptures,
  prepareCapture,
  removeCapture,
} from "./capture-service.ts";

const authed = os.capture.use(requireSession);
const anyone = os.capture.use(optionalSession);

export const captureRouter = {
  build: authed.build.handler(
    async ({ context, input }) => await buildCapture(context.session.user, input.id),
  ),

  create: anyone.create.handler(
    async ({ context, input }) => await createCapture(context.session?.user ?? null, input),
  ),

  get: authed.get.handler(
    async ({ context, input }) => await getCapture(context.session.user, input.id),
  ),

  list: authed.list.handler(async ({ context }) => await listCaptures(context.session.user)),

  prepare: anyone.prepare.handler(
    async ({ context, input }) =>
      await prepareCapture(context.session?.user ?? null, input, context.headers),
  ),

  remove: authed.remove.handler(
    async ({ context, input }) => await removeCapture(context.session.user, input.id),
  ),
};
