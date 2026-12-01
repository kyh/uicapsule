import { adminRouter } from "./admin/admin-router.ts";
import { captureRouter } from "./capture/capture-router.ts";
import { componentRouter } from "./component/component-router.ts";
import { os } from "./orpc.ts";
import { userRouter } from "./user/user-router.ts";

/** `os.router` fails to compile if any contract procedure is missing or mistyped. */
export const appRouter = os.router({
  admin: adminRouter,
  capture: captureRouter,
  component: componentRouter,
  user: userRouter,
});
