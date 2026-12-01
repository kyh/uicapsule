import { os, requireAdmin } from "../orpc.ts";
import { acceptCapture, declineCapture, listQueue, listReview, review } from "./admin-service.ts";

const admin = os.admin.use(requireAdmin);

export const adminRouter = {
  accept: admin.accept.handler(async ({ input }) => await acceptCapture(input.id)),

  decline: admin.decline.handler(async ({ input }) => await declineCapture(input.id, input.reason)),

  queue: admin.queue.handler(async ({ input }) => await listQueue(input.status)),

  review: admin.review.handler(async ({ context, input }) => {
    const reviewed = await review(input);
    context.featuredChanged();

    return reviewed;
  }),

  submissions: admin.submissions.handler(async ({ input }) => await listReview(input.status)),
};
