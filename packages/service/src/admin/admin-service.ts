import "server-only";

import { componentView } from "../component/component-publish.ts";
import { listAllComponents } from "../component/component-store.ts";

/** Every account's components, newest first. */
export const listAllComponentViews = async () => {
  const rows = await listAllComponents();

  return await Promise.all(
    rows.flatMap(({ component, handle }) =>
      handle === null ? [] : [componentView(handle, component)],
    ),
  );
};
