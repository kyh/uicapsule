import { os, requireSession } from "../orpc";
import {
  createBookmark,
  getBookmark,
  listBookmarks,
  prepareBookmark,
  removeBookmark,
} from "./bookmark-service";

const authed = os.bookmark.use(requireSession);

export const bookmarkRouter = {
  create: authed.create.handler(
    async ({ context, input }) => await createBookmark(context.session.user, input),
  ),

  get: authed.get.handler(
    async ({ context, input }) => await getBookmark(context.session.user, input.id),
  ),

  list: authed.list.handler(async ({ context }) => await listBookmarks(context.session.user)),

  prepare: authed.prepare.handler(
    async ({ context, input }) => await prepareBookmark(context.session.user, input),
  ),

  remove: authed.remove.handler(
    async ({ context, input }) => await removeBookmark(context.session.user, input.id),
  ),
};
