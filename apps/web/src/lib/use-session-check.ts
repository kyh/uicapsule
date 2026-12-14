import { useState } from "react";

import { authClient } from "#/lib/auth-client.ts";

/**
 * The client session, plus whether its first check has finished. better-auth sets `isPending`
 * again when a signed-out session refetches, so `isPending` alone can't tell a first load from a
 * background refetch; `checked` stays true once the first one settles.
 */
export const useSessionCheck = () => {
  const session = authClient.useSession();
  const [checked, setChecked] = useState(false);

  if (!session.isPending && !checked) {
    setChecked(true);
  }

  return { ...session, checked };
};
