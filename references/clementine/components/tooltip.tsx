import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { useState } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import "./tooltip.css";

export type TooltipTriggerProps = Omit<ComponentProps<"button">, "type">;

export const Tooltip = ({
  content,
  children,
}: {
  content: ReactNode;
  children: (props: TooltipTriggerProps) => ReactElement;
}) => {
  const [wrap, setWrap] = useState<HTMLSpanElement | null>(null);

  return (
    <TooltipPrimitive.Root>
      <span className="cl-anchor" data-slot="tooltip" ref={setWrap}>
        <TooltipPrimitive.Trigger delay={400} render={children} />
        {wrap ? (
          <TooltipPrimitive.Portal container={wrap} keepMounted>
            <TooltipPrimitive.Positioner className="cl-positioner" side="top" sideOffset={8}>
              <TooltipPrimitive.Popup className="cl-tooltip" data-slot="tooltip-content">
                {content}
              </TooltipPrimitive.Popup>
            </TooltipPrimitive.Positioner>
          </TooltipPrimitive.Portal>
        ) : null}
      </span>
    </TooltipPrimitive.Root>
  );
};
