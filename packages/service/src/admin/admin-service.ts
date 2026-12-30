import "server-only";

import { ownComponentView } from "../reference/component-publish.ts";
import { listAllComponents } from "../reference/component-store.ts";

/** Every account's published components, newest first. */
export const listAllComponentViews = async () => {
  const rows = await listAllComponents();

  return await Promise.all(
    rows.flatMap(({ handle, ...row }) => (handle === null ? [] : [ownComponentView(handle, row)])),
  );
};
