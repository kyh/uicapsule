import { Toaster } from "@repo/ui/components/toast";

import { mountUiRoot } from "../ui-root/mount.tsx";
import { PostsApp } from "./app.tsx";

/**
 * Mounts the one-click save in its own shadow root (`mountUiRoot`). `pick` opens "Save to" for the
 * post the page itself is about.
 */
export const mountPosts = () => {
  const { container, host, root } = mountUiRoot("uicapsule-posts");
  let pageAsks = 0;

  const render = () => {
    root.render(
      <>
        <PostsApp container={container} host={host} pageAsks={pageAsks} />
        <Toaster container={container} />
      </>,
    );
  };

  render();

  return {
    pick: () => {
      pageAsks += 1;
      render();
    },
  };
};
