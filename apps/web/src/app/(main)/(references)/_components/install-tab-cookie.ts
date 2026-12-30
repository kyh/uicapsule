import { cookies } from "next/headers";

import { INSTALL_TAB_COOKIE, parseInstallTab } from "./install-tab.ts";

/** The install tab the visitor last picked; unawaited, so only the install box waits on it. */
export const readInstallTab = async () => {
  const store = await cookies();

  return parseInstallTab(store.get(INSTALL_TAB_COOKIE)?.value);
};
