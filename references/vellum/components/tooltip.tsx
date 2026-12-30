"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import type { TriggerProps } from "./popover";

/** A short label for an icon control, after a 400ms rest; never the only way to the info. */
export const Tooltip = ({
  content,
  render,
}: {
  content: ReactNode;
  render: (props: TriggerProps) => ReactElement;
}) => {
  const [wrap, setWrap] = useState<HTMLSpanElement | null>(null);

  return (
    <TooltipPrimitive.Root>
      <span className="v-anchor" data-slot="tooltip" ref={setWrap}>
        <TooltipPrimitive.Trigger closeDelay={0} delay={400} render={render} />
        {wrap ? (
          <TooltipPrimitive.Portal container={wrap} keepMounted>
            <TooltipPrimitive.Positioner className="v-positioner" side="top" sideOffset={6}>
              <TooltipPrimitive.Popup className="v-tooltip" data-slot="tooltip-content">
                {content}
              </TooltipPrimitive.Popup>
            </TooltipPrimitive.Positioner>
          </TooltipPrimitive.Portal>
        ) : null}
      </span>
    </TooltipPrimitive.Root>
  );
};
