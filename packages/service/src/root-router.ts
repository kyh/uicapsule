import { adminRouter } from "./admin/admin-router";
import { captureRouter } from "./capture/capture-router";
import { componentRouter } from "./component/component-router";
import { os } from "./orpc";
import { userRouter } from "./user/user-router";

/** `os.router` fails to compile if any contract procedure is missing or mistyped. */
export const appRouter = os.router({
  admin: adminRouter,
  capture: captureRouter,
  component: componentRouter,
  user: userRouter,
});

export type AppRouter = typeof appRouter;
