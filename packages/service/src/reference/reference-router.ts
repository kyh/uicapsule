import { optionalSession, os, requireSession } from "../orpc.ts";
import {
  buildReference,
  createReference,
  getReference,
  listReferenceSummaries,
  listReferenceTags,
  prepareReference,
  previewReferenceLink,
  removeReference,
  saveLink,
  updateReference,
} from "./reference-service.ts";

const authed = os.reference.use(requireSession);
const anyone = os.reference.use(optionalSession);

export const referenceRouter = {
  build: authed.build.handler(
    async ({ context, input }) => await buildReference(context.session.user, input.id),
  ),

  create: anyone.create.handler(
    async ({ context, input }) =>
      await createReference(
        context.session?.user ?? { headers: context.headers, kind: "visitor" },
        input,
      ),
  ),

  get: authed.get.handler(
    async ({ context, input }) => await getReference(context.session.user, input.id),
  ),

  list: authed.list.handler(
    async ({ context }) => await listReferenceSummaries(context.session.user),
  ),

  prepare: anyone.prepare.handler(
    async ({ context, input }) =>
      await prepareReference(context.session?.user ?? null, input, context.headers),
  ),

  preview: authed.preview.handler(async ({ input }) => await previewReferenceLink(input.url)),

  saveLink: authed.saveLink.handler(
    async ({ context, input }) => await saveLink(context.session.user, input),
  ),

  tags: authed.tags.handler(async ({ context }) => await listReferenceTags(context.session.user)),

  update: authed.update.handler(
    async ({ context, input }) => await updateReference(context.session.user, input),
  ),

  remove: authed.remove.handler(
    async ({ context, input }) => await removeReference(context.session.user, input.id),
  ),
};
