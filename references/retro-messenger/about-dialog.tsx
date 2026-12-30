"use client";

import { use } from "react";
import { Dialog } from "@base-ui/react/dialog";

import { ChromeContext, GlossButton, MessengerMark, PopupPanel } from "./chrome";

export interface AboutDialogProps {
  appName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const AboutDialog = ({ appName, open, onOpenChange }: AboutDialogProps) => {
  const { style } = use(ChromeContext);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20" />
        <Dialog.Viewport className="fixed inset-0 z-50 grid place-items-center p-4" style={style}>
          <Dialog.Popup
            data-slot="retro-messenger-about"
            render={
              <PopupPanel className="w-64 rounded-t-lg border-(--rm-frame) bg-(--rm-surface) p-0 shadow-[4px_6px_18px_rgb(0_0_0/0.45)]" />
            }
          >
            <Dialog.Title className="flex h-7 items-center gap-1.5 rounded-t-[7px] bg-[linear-gradient(to_bottom,var(--rm-title-a)_0%,var(--rm-title-b)_45%,var(--rm-title-c)_50%,var(--rm-title-d)_100%)] px-2 font-bold tracking-wide text-white [text-shadow:1px_1px_1px_rgb(0_0_0/0.5)]">
              {`About ${appName}`}
            </Dialog.Title>
            <div className="flex items-start gap-3 p-3">
              <MessengerMark className="size-9 shrink-0" />
              <Dialog.Description>
                Version 6.0. Drag windows by the title bar, or focus it and use the arrow keys.
                Enter sends, Shift+Enter starts a new line.
              </Dialog.Description>
            </div>
            <div className="flex justify-end px-3 pb-3">
              <Dialog.Close
                render={<GlossButton className="h-6 px-5 font-bold pointer-coarse:h-9" />}
              >
                OK
              </Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
