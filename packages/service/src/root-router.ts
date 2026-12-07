import { adminRouter } from "./admin/admin-router.ts";
import { referenceRouter } from "./reference/reference-router.ts";
import { componentRouter } from "./component/component-router.ts";
import { os } from "./orpc.ts";
import { userRouter } from "./user/user-router.ts";

/** `os.router` fails to compile if any contract procedure is missing or mistyped. */
export const appRouter = os.router({
  admin: adminRouter,
  reference: referenceRouter,
  component: componentRouter,
  user: userRouter,
});
