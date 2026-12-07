import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { useState } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import "./menu.css";

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  onSelect: () => void;
}

export type MenuTriggerProps = Omit<ComponentProps<"button">, "type">;

interface MenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  items: readonly MenuItem[];
  trigger: (props: MenuTriggerProps) => ReactElement;
  align?: "start" | "end";
}

export const Menu = ({ open, onOpenChange, label, items, trigger, align = "start" }: MenuProps) => {
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);

  return (
    <MenuPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <div className="cl-anchor" data-slot="menu" ref={setWrap}>
        <MenuPrimitive.Trigger render={trigger} />
        {wrap ? (
          <MenuPrimitive.Portal container={wrap} keepMounted>
            <MenuPrimitive.Positioner
              align={align}
              className="cl-positioner"
              positionMethod="fixed"
              side="bottom"
              sideOffset={8}
            >
              <MenuPrimitive.Popup
                aria-label={label}
                className="cl-popover cl-menu"
                data-align={align}
                data-slot="menu-content"
              >
                {items.map((item) => (
                  <MenuPrimitive.Item
                    className="cl-menu__item"
                    data-danger={item.danger === true || undefined}
                    data-slot="menu-item"
                    key={item.label}
                    onClick={() => {
                      item.onSelect();
                    }}
                  >
                    {item.icon}
                    {item.label}
                  </MenuPrimitive.Item>
                ))}
              </MenuPrimitive.Popup>
            </MenuPrimitive.Positioner>
          </MenuPrimitive.Portal>
        ) : null}
      </div>
    </MenuPrimitive.Root>
  );
};
