import { optionalSession, os, requireSession } from "../orpc.ts";
import {
  buildReference,
  createReference,
  getReference,
  listReferences,
  prepareReference,
  previewReferenceLink,
  removeReference,
  searchReferences,
  updateReference,
} from "./reference-service.ts";

const authed = os.reference.use(requireSession);
const anyone = os.reference.use(optionalSession);

export const referenceRouter = {
  build: authed.build.handler(
    async ({ context, input }) => await buildReference(context.session.user, input.id),
  ),

  create: anyone.create.handler(
    async ({ context, input }) => await createReference(context.session?.user ?? null, input),
  ),

  get: authed.get.handler(
    async ({ context, input }) => await getReference(context.session.user, input.id),
  ),

  list: authed.list.handler(async ({ context }) => await listReferences(context.session.user)),

  prepare: anyone.prepare.handler(
    async ({ context, input }) =>
      await prepareReference(context.session?.user ?? null, input, context.headers),
  ),

  preview: authed.preview.handler(async ({ input }) => await previewReferenceLink(input.url)),

  search: authed.search.handler(
    async ({ context, input }) => await searchReferences(context.session.user, input),
  ),

  update: authed.update.handler(
    async ({ context, input }) => await updateReference(context.session.user, input),
  ),

  remove: authed.remove.handler(
    async ({ context, input }) => await removeReference(context.session.user, input.id),
  ),
};
