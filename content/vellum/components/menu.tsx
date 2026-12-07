"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import type { TriggerProps } from "./popover";

export interface MenuAction {
  label: string;
  icon?: ReactNode;
  tone?: "fail";
  onSelect: () => void;
}

/** A list of actions from one trigger; the trigger is any Button the caller renders. */
export const Menu = ({
  label,
  renderTrigger,
  items,
  align = "end",
}: {
  label: string;
  renderTrigger: (props: TriggerProps) => ReactElement;
  items: readonly (MenuAction | "separator")[];
  align?: "start" | "end";
}) => {
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);

  return (
    <MenuPrimitive.Root>
      <div className="v-anchor" data-slot="dropdown-menu" ref={setWrap}>
        <MenuPrimitive.Trigger render={renderTrigger} />
        {wrap ? (
          <MenuPrimitive.Portal container={wrap} keepMounted>
            <MenuPrimitive.Positioner
              align={align}
              className="v-positioner"
              positionMethod="fixed"
              side="bottom"
              sideOffset={6}
            >
              <MenuPrimitive.Popup
                aria-label={label}
                className="v-pop v-overlay"
                data-slot="dropdown-menu-content"
              >
                {items.map((item, index) =>
                  item === "separator" ? (
                    <MenuPrimitive.Separator
                      className="v-menu-sep"
                      data-slot="dropdown-menu-separator"
                      key={`separator-${index}`}
                    />
                  ) : (
                    <MenuPrimitive.Item
                      className="v-menu-item"
                      data-slot="dropdown-menu-item"
                      data-tone={item.tone}
                      key={item.label}
                      onClick={() => {
                        item.onSelect();
                      }}
                    >
                      {item.icon}
                      {item.label}
                    </MenuPrimitive.Item>
                  ),
                )}
              </MenuPrimitive.Popup>
            </MenuPrimitive.Positioner>
          </MenuPrimitive.Portal>
        ) : null}
      </div>
    </MenuPrimitive.Root>
  );
};
