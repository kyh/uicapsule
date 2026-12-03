import { listRequestIssues } from "../github/github-issue.ts";
import { os, requireAdmin } from "../orpc.ts";
import { listAllComponentViews } from "./admin-service.ts";

const admin = os.admin.use(requireAdmin);

export const adminRouter = {
  components: admin.components.handler(async () => await listAllComponentViews()),
  requests: admin.requests.handler(async () => await listRequestIssues()),
};
