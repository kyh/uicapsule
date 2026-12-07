import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { useEffect, useId, useRef, useState } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";

import { Kbd } from "./badge";
import { Button } from "./button";
import { Icon } from "./icon";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer: ReactNode;
  note?: string;
  size?: "lg";
}

/** One modal sheet of paper over a dimmed page: the question and its fields first, then a ruled strip of actions. It appears at full size and never grows. */
export const Dialog = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  note,
  size,
}: DialogProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;

    if (!dialog) {
      return;
    }

    dialog.setAttribute("closedby", "any");

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const hasDescription = Boolean(description);

  return (
    <dialog
      aria-describedby={hasDescription ? descId : undefined}
      aria-labelledby={titleId}
      className="fj-dialog"
      data-size={size}
      onClose={() => {
        onOpenChange(false);
      }}
      ref={ref}
    >
      {open ? (
        <>
          <div className="fj-dialog-card">
            <div className="fj-dialog-head">
              <div>
                <h2 className="fj-dialog-title" id={titleId}>
                  {title}
                </h2>
                {hasDescription && (
                  <p className="fj-dialog-desc" id={descId}>
                    {description}
                  </p>
                )}
              </div>
              <Button
                aria-label="Close"
                onClick={() => {
                  onOpenChange(false);
                }}
                size="icon-sm"
                variant="ghost"
              >
                <Icon icon={X} />
              </Button>
            </div>
            {children}
          </div>
          <div className="fj-dialog-foot">
            {note !== undefined && note !== "" ? <p>{note}</p> : null}
            {footer}
          </div>
        </>
      ) : null}
    </dialog>
  );
};

export type TriggerProps = Omit<ComponentProps<"button">, "type">;

interface PopoverProps {
  renderTrigger: (props: TriggerProps) => ReactElement;
  children: ReactNode;
  label: string;
  align?: "end";
  side?: "top";
}

/** A non-modal panel on paper with the overlay shadow. Escape or a click outside closes it. */
export const Popover = ({ renderTrigger, children, label, align, side }: PopoverProps) => {
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);

  return (
    <PopoverPrimitive.Root>
      <div className="fj-anchor" data-slot="popover" ref={setWrap}>
        <PopoverPrimitive.Trigger render={renderTrigger} />
        {wrap ? (
          <PopoverPrimitive.Portal container={wrap}>
            <PopoverPrimitive.Positioner
              align={align ?? "start"}
              className="fj-positioner"
              side={side ?? "bottom"}
              sideOffset={6}
            >
              <PopoverPrimitive.Popup
                aria-label={label}
                className="fj-overlay fj-popover"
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

interface TooltipProps {
  content: ReactNode;
  align?: "center" | "start";
  children: (props: TriggerProps) => ReactElement;
}

/** Names an icon-only control after 400ms of hover, or at once on keyboard focus. */
export const Tooltip = ({ content, align = "center", children }: TooltipProps) => {
  const [wrap, setWrap] = useState<HTMLSpanElement | null>(null);

  return (
    <TooltipPrimitive.Root>
      <span className="fj-anchor" data-slot="tooltip" ref={setWrap}>
        <TooltipPrimitive.Trigger closeDelay={0} delay={400} render={children} />
        {wrap ? (
          <TooltipPrimitive.Portal container={wrap}>
            <TooltipPrimitive.Positioner
              align={align}
              className="fj-positioner"
              side="top"
              sideOffset={6}
            >
              <TooltipPrimitive.Popup className="fj-tooltip" data-slot="tooltip-content">
                {content}
              </TooltipPrimitive.Popup>
            </TooltipPrimitive.Positioner>
          </TooltipPrimitive.Portal>
        ) : null}
      </span>
    </TooltipPrimitive.Root>
  );
};

export interface MenuEntry {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  shortcut?: string;
}

interface MenuProps {
  label: string;
  items: MenuEntry[];
  renderTrigger: (props: TriggerProps) => ReactElement;
  align?: "end";
}

/** Actions on one object, in words. Arrows move, a listed letter picks its item, and Escape hands focus back to the trigger. */
export const Menu = ({ label, items, renderTrigger, align }: MenuProps) => {
  const [open, setOpen] = useState(false);
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);

  return (
    <MenuPrimitive.Root onOpenChange={setOpen} open={open}>
      <div className="fj-anchor" data-slot="dropdown-menu" ref={setWrap}>
        <MenuPrimitive.Trigger render={renderTrigger} />
        {wrap ? (
          <MenuPrimitive.Portal container={wrap}>
            <MenuPrimitive.Positioner
              align={align ?? "start"}
              className="fj-positioner"
              positionMethod="fixed"
              side="bottom"
              sideOffset={6}
            >
              <MenuPrimitive.Popup
                aria-label={label}
                className="fj-overlay fj-popover fj-menu"
                data-slot="dropdown-menu-content"
                onKeyDown={(event) => {
                  if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) {
                    return;
                  }

                  const match = items.find(
                    (item) => item.shortcut?.toLowerCase() === event.key.toLowerCase(),
                  );

                  if (match) {
                    event.preventDefault();
                    event.preventBaseUIHandler();
                    setOpen(false);
                    match.onSelect();
                  }
                }}
              >
                {items.map((item) => (
                  <MenuPrimitive.Item
                    className="fj-menu-item"
                    data-slot="dropdown-menu-item"
                    data-variant={item.destructive === true ? "destructive" : undefined}
                    key={item.label}
                    onClick={() => {
                      item.onSelect();
                    }}
                  >
                    {item.label}
                    {item.shortcut !== undefined && item.shortcut !== "" ? (
                      <span className="fj-menu-meta">
                        <Kbd>{item.shortcut}</Kbd>
                      </span>
                    ) : null}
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

interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string> {
  label: string;
  options: readonly SelectOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  hint?: string;
}

/** A native select. Browsers that support a styleable picker get Fjord paper and the overlay shadow; the rest keep their own menu. */
export const Select = <T extends string>({
  label,
  options,
  value,
  onValueChange,
  hint,
}: SelectProps<T>) => {
  const id = useId();

  return (
    <div className="fj-field">
      <label className="fj-field-label" htmlFor={id}>
        {label}
      </label>
      <div className="fj-select-wrap">
        <select
          aria-describedby={hint !== undefined && hint !== "" ? `${id}-hint` : undefined}
          className="fj-input fj-select"
          id={id}
          onChange={(event) => {
            const next = options.find((option) => option.value === event.target.value);

            if (next) {
              onValueChange(next.value);
            }
          }}
          value={value}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon icon={ChevronDown} size={12} />
      </div>
      {hint !== undefined && hint !== "" ? (
        <p className="fj-field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
};
