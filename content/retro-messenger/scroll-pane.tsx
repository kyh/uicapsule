import type { ReactNode, RefObject, UIEventHandler } from "react";
import { ScrollArea } from "@base-ui/react/scroll-area";
import { cn } from "cn";

import { FOCUS } from "./chrome";

export interface ScrollPaneProps {
  className?: string;
  children: ReactNode;
  viewportRef?: RefObject<HTMLDivElement | null>;
  onScroll?: UIEventHandler<HTMLDivElement>;
}

export const ScrollPane = ({ className, children, viewportRef, onScroll }: ScrollPaneProps) => (
  <ScrollArea.Root className={cn("relative min-h-0 flex-1", className)}>
    <ScrollArea.Viewport
      ref={viewportRef}
      onScroll={onScroll}
      className={cn(
        "size-full overscroll-contain data-has-overflow-y:pr-3.5",
        FOCUS,
        "focus-visible:-outline-offset-2",
      )}
    >
      {children}
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar className="flex w-3.5 justify-center border-l border-[#e0e0e0] bg-[#f3f3f3] p-px">
      <ScrollArea.Thumb className="w-full rounded-[2px] border border-(--rm-button-edge) bg-linear-to-r from-(--rm-head-from) to-(--rm-head-to) shadow-[inset_1px_1px_0_#fff]" />
    </ScrollArea.Scrollbar>
  </ScrollArea.Root>
);
