import { os } from "./orpc.ts";
import { requestRouter } from "./request/request-router.ts";
import { userRouter } from "./user/user-router.ts";

/** `os.router` fails to compile if any contract procedure is missing or mistyped. */
export const appRouter = os.router({
  request: requestRouter,
  user: userRouter,
});
