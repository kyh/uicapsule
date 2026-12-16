import { useState } from "react";

import { authClient } from "#/lib/auth-client.ts";

/**
 * The client session, plus whether its first check has finished and whether it found no session.
 * better-auth sets `isPending` again when a signed-out session refetches, so `isPending` alone
 * can't tell a first load from a background refetch; `checked` stays true once the first one
 * settles. `signedOut` is true only when the server answered with no session, not when the check
 * failed.
 */
export const useSessionCheck = () => {
  const session = authClient.useSession();
  const [checked, setChecked] = useState(false);

  if (!session.isPending && !checked) {
    setChecked(true);
  }

  const signedOut =
    checked && session.data === null && (session.error === null || session.error.status === 401);

  return { ...session, checked, signedOut };
};
