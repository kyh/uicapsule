import { archiveRequest, listRequestIssues, markRequestReady } from "../github/github-issue.ts";
import { os, requireAdmin } from "../orpc.ts";
import { listAllComponentViews } from "./admin-service.ts";

const admin = os.admin.use(requireAdmin);

export const adminRouter = {
  archive: admin.archive.handler(async ({ input }) => {
    await archiveRequest(input.number);
  }),
  components: admin.components.handler(async () => await listAllComponentViews()),
  markReady: admin.markReady.handler(async ({ input }) => {
    await markRequestReady(input.number);
  }),
  requests: admin.requests.handler(async () => await listRequestIssues()),
};
