import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Fragment, useState } from "react";
import type { ReactElement } from "react";
import type { LucideIcon } from "lucide-react";

import { Icon } from "./icon";
import { Kbd } from "./tag";
import { placement } from "./popover";
import type { TriggerProps } from "./popover";

export interface MenuItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  shortcut?: string;
  tone?: "fail";
  separatorBefore?: boolean;
}

interface MenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  items: MenuItem[];
  onSelect: (id: string) => void;
  renderTrigger: (props: TriggerProps) => ReactElement;
}

/** A menu button with arrow-key focus, Escape to close, and a ruled danger section. */
export const DropdownMenu = ({
  open,
  onOpenChange,
  label,
  items,
  onSelect,
  renderTrigger,
}: MenuProps) => {
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);

  return (
    <MenuPrimitive.Root onOpenChange={onOpenChange} open={open}>
      <div className="hx-anchor" data-slot="dropdown-menu" ref={setWrap}>
        <MenuPrimitive.Trigger render={renderTrigger} />
        {wrap ? (
          <MenuPrimitive.Portal container={wrap}>
            <MenuPrimitive.Positioner
              {...placement("bottom-end")}
              className="hx-positioner"
              positionMethod="fixed"
              sideOffset={4}
            >
              <MenuPrimitive.Popup
                aria-label={label}
                className="hx-overlay hx-menu"
                data-slot="dropdown-menu-content"
              >
                {items.map((item) => (
                  <Fragment key={item.id}>
                    {item.separatorBefore === true ? (
                      <MenuPrimitive.Separator
                        className="hx-menu-sep"
                        data-slot="dropdown-menu-separator"
                      />
                    ) : null}
                    <MenuPrimitive.Item
                      className="hx-menu-item"
                      data-slot="dropdown-menu-item"
                      data-tone={item.tone}
                      onClick={() => {
                        onSelect(item.id);
                      }}
                    >
                      {item.icon ? <Icon icon={item.icon} /> : null}
                      <span className="hx-grow">{item.label}</span>
                      {item.shortcut !== undefined && item.shortcut !== "" ? (
                        <Kbd>{item.shortcut}</Kbd>
                      ) : null}
                    </MenuPrimitive.Item>
                  </Fragment>
                ))}
              </MenuPrimitive.Popup>
            </MenuPrimitive.Positioner>
          </MenuPrimitive.Portal>
        ) : null}
      </div>
    </MenuPrimitive.Root>
  );
};
