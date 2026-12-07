import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { useState } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import "./popover.css";

export type TriggerProps = Omit<ComponentProps<"button">, "type">;

interface PopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: (props: TriggerProps) => ReactElement;
  title: string;
  children: ReactNode;
  align?: "start" | "end";
}

export const Popover = ({
  open,
  onOpenChange,
  trigger,
  title,
  children,
  align = "start",
}: PopoverProps) => {
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <div className="cl-anchor" data-slot="popover" ref={setWrap}>
        <PopoverPrimitive.Trigger render={trigger} />
        {wrap ? (
          <PopoverPrimitive.Portal container={wrap} keepMounted>
            <PopoverPrimitive.Positioner
              align={align}
              className="cl-positioner"
              side="bottom"
              sideOffset={8}
            >
              <PopoverPrimitive.Popup
                aria-label={title}
                className="cl-popover"
                data-align={align}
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
