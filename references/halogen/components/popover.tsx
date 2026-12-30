import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { useState } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { cx } from "../lib/cx";

export type TriggerProps = Omit<ComponentProps<"button">, "type">;

export type OverlaySide = "bottom" | "bottom-end" | "top";

export const placement = (side: OverlaySide) =>
  ({
    align: side === "bottom-end" ? "end" : "start",
    side: side === "top" ? "top" : "bottom",
  }) as const;

interface PopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  renderTrigger: (props: TriggerProps) => ReactElement;
  side?: OverlaySide;
  label: string;
  className?: string;
  children: ReactNode;
}

/** A non-modal dialog pinned to its trigger, flipped and clamped to stay inside the viewport. */
export const Popover = ({
  open,
  onOpenChange,
  renderTrigger,
  side = "bottom",
  label,
  className,
  children,
}: PopoverProps) => {
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);

  return (
    <PopoverPrimitive.Root onOpenChange={onOpenChange} open={open}>
      <div className="hx-anchor" data-slot="popover" ref={setWrap}>
        <PopoverPrimitive.Trigger render={renderTrigger} />
        {wrap ? (
          <PopoverPrimitive.Portal container={wrap}>
            <PopoverPrimitive.Positioner
              {...placement(side)}
              className="hx-positioner"
              positionMethod="fixed"
              sideOffset={4}
            >
              <PopoverPrimitive.Popup
                aria-label={label}
                className={cx("hx-overlay", className ?? "hx-popover")}
                data-slot="popover-content"
                initialFocus={false}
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

/** Names a glyph-only control on hover and focus. */
export const Tooltip = ({
  label,
  renderTrigger,
}: {
  label: string;
  renderTrigger: (props: TriggerProps) => ReactElement;
}) => {
  const [wrap, setWrap] = useState<HTMLSpanElement | null>(null);

  return (
    <TooltipPrimitive.Root>
      <span className="hx-anchor" data-slot="tooltip" ref={setWrap}>
        <TooltipPrimitive.Trigger closeDelay={0} delay={0} render={renderTrigger} />
        {wrap ? (
          <TooltipPrimitive.Portal container={wrap}>
            <TooltipPrimitive.Positioner className="hx-positioner" side="top" sideOffset={8}>
              <TooltipPrimitive.Popup className="hx-tooltip" data-slot="tooltip-content">
                {label}
              </TooltipPrimitive.Popup>
            </TooltipPrimitive.Positioner>
          </TooltipPrimitive.Portal>
        ) : null}
      </span>
    </TooltipPrimitive.Root>
  );
};
