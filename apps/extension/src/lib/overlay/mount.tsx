import { inspectorCss } from "@repo/inspector/styles";
import { Toaster } from "@repo/ui/components/toast";

import type { OverlayStart } from "../messages.ts";
import { mountUiRoot } from "../ui-root/mount.tsx";
import { OverlayApp } from "./app.tsx";

/**
 * Mounts the overlay in its own shadow root (`mountUiRoot`), with the inspector's styles for the
 * bar. The inspector layer sits at the bottom of the root, so the save dialog and toasts, which
 * portal beside it, stay above the selection frame. The root is open because a closed one hides the focused field from the window key
 * listeners, so shortcuts would fire while typing. `start` (re)opens the bar for a tool, and only
 * the run it opened last may close the overlay: an earlier one's toast can outlive it. `destroy`
 * takes it all away.
 */
export const mountOverlay = (onClosed: () => void) => {
  const ui = mountUiRoot("uicapsule-capture", `${inspectorCss}\n.uic-inspector { z-index: 0; }`);
  let runs = 0;
  let gone = false;

  const destroy = () => {
    if (!gone) {
      gone = true;
      ui.destroy();
      onClosed();
    }
  };

  return {
    destroy,
    start: (start: OverlayStart) => {
      runs += 1;
      const run = runs;

      ui.root.render(
        <>
          <OverlayApp
            key={run}
            container={ui.container}
            start={start}
            onClose={() => {
              if (run === runs) {
                destroy();
              }
            }}
          />
          <Toaster container={ui.container} />
        </>,
      );
    },
  };
};
