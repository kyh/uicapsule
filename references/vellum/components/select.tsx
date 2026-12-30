"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Check, ChevronsUpDown } from "lucide-react";
import { useState } from "react";

/** A pill trigger that opens a ring-lifted list of radio items; choosing one closes it. */
export const Select = <T extends string>({
  label,
  options,
  value,
  onValueChange,
  size = "md",
  disabled = false,
  hideLabel = true,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onValueChange: (value: T) => void;
  size?: "sm" | "md";
  disabled?: boolean;
  hideLabel?: boolean;
}) => {
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);

  return (
    <SelectPrimitive.Root
      disabled={disabled}
      items={options}
      onValueChange={(next) => {
        const option = options.find((entry) => entry.value === next);

        if (option) {
          onValueChange(option.value);
        }
      }}
      value={value}
    >
      <div
        className="v-anchor"
        data-slot="select"
        ref={setWrap}
        style={hideLabel ? undefined : { display: "grid", gap: 6 }}
      >
        <SelectPrimitive.Label className={hideLabel ? "v-sr" : "v-label"} data-slot="select-label">
          {label}
        </SelectPrimitive.Label>
        <SelectPrimitive.Trigger
          className="v-select-trigger"
          data-size={size}
          data-slot="select-trigger"
        >
          <SelectPrimitive.Value data-slot="select-value" />
          <ChevronsUpDown aria-hidden />
        </SelectPrimitive.Trigger>
        {wrap ? (
          <SelectPrimitive.Portal container={wrap}>
            <SelectPrimitive.Positioner
              align="end"
              alignItemWithTrigger={false}
              className="v-positioner"
              positionMethod="fixed"
              side="bottom"
              sideOffset={6}
            >
              <SelectPrimitive.Popup
                className="v-pop v-overlay"
                data-list=""
                data-slot="select-content"
              >
                {options.map((option) => (
                  <SelectPrimitive.Item
                    className="v-menu-item"
                    data-slot="select-item"
                    key={option.value}
                    value={option.value}
                  >
                    <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                    <SelectPrimitive.ItemIndicator
                      render={<Check aria-hidden className="v-menu-check" />}
                    />
                  </SelectPrimitive.Item>
                ))}
              </SelectPrimitive.Popup>
            </SelectPrimitive.Positioner>
          </SelectPrimitive.Portal>
        ) : null}
      </div>
    </SelectPrimitive.Root>
  );
};
