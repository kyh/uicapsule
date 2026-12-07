"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { useState } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

export type TriggerProps = Omit<ComponentProps<"button">, "type">;

/** A small anchored panel, opened and closed through open and onOpenChange. */
export const Popover = ({
  open,
  onOpenChange,
  renderTrigger,
  title,
  children,
  align = "start",
  side = "bottom",
  width = 288,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  renderTrigger: (props: TriggerProps) => ReactElement;
  title: string;
  children: ReactNode;
  align?: "start" | "end";
  side?: "top" | "bottom";
  width?: number;
}) => {
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);

  return (
    <PopoverPrimitive.Root onOpenChange={onOpenChange} open={open}>
      <div className="v-anchor" data-slot="popover" ref={setWrap}>
        <PopoverPrimitive.Trigger render={renderTrigger} />
        {wrap ? (
          <PopoverPrimitive.Portal container={wrap} keepMounted>
            <PopoverPrimitive.Positioner
              align={align}
              className="v-positioner"
              side={side}
              sideOffset={6}
            >
              <PopoverPrimitive.Popup
                aria-label={title}
                className="v-pop v-overlay"
                data-padded=""
                data-slot="popover-content"
                initialFocus={false}
                style={{ width: `min(${width}px, calc(100vw - 32px))` }}
              >
                {children}
              </PopoverPrimitive.Popup>
            </PopoverPrimitive.Positioner>
          </PopoverPrimitive.Portal>
        ) : null}
      </div>
    </PopoverPrimitive.Root>
  );
};
