"use client";

import { useState } from "react";
import type { ReactNode } from "react";

import { CapText } from "#/components/cap-text.tsx";
import { cn } from "cn";
import { RadioGroup, RadioGroupItem } from "#/components/radio-group.tsx";

interface Segment<Value extends string> {
  readonly icon?: ReactNode;
  readonly label: string;
  readonly value: Value;
}

/**
 * One choice from a few, side by side in equal segments with a pill sliding to the chosen one. A
 * segment with an icon shows only the icon and is named by its label; a `value` of null chooses
 * nothing. A radio group, so Tab lands on the chosen segment and the arrow keys choose. Base UI
 * sets the group's tab stop once, from the radio checked at mount, so a value changed from outside
 * remounts the radios to move it; the pill stays mounted and still slides. The `pill` variant is an
 * outlined capsule of round icons, sized for touch, for the phone drawer's theme switcher.
 */
export const SegmentedControl = <Value extends string>({
  className,
  label,
  labelId,
  options,
  value,
  onChange,
  variant = "default",
}: {
  className?: string;
  label?: string;
  labelId?: string;
  options: readonly Segment<Value>[];
  value: Value | null;
  onChange: (value: Value) => void;
  variant?: "default" | "pill";
}) => {
  const [chosen, setChosen] = useState(value);
  const [generation, setGeneration] = useState(0);
  const pill = variant === "pill";
  const gap = pill ? "2px" : "0px";
  const index = options.findIndex((option) => option.value === value);

  if (value !== chosen) {
    setChosen(value);
    setGeneration((current) => current + 1);
  }

  return (
    <div
      data-slot="segmented-control"
      data-variant={variant}
      className={cn("relative shrink-0", pill && "bg-background rounded-full border", className)}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-0 transition-[translate,opacity] duration-200 ease-out-quint",
          pill ? "bg-accent rounded-full" : "bg-foreground/8 dark:bg-foreground/12 rounded-md",
          index === -1 && "opacity-0",
        )}
        style={{
          translate: `calc(${Math.max(0, index)} * (100% + ${gap})) 0`,
          width: `calc((100% - ${options.length - 1} * ${gap}) / ${options.length})`,
        }}
      />
      <RadioGroup
        key={generation}
        aria-label={label}
        aria-labelledby={labelId}
        value={value}
        className={cn("auto-cols-fr grid-flow-col", pill ? "gap-0.5" : "gap-0")}
        onValueChange={(next) => {
          if (next !== null) {
            setChosen(next);
            onChange(next);
          }
        }}
      >
        {options.map((option) => (
          <RadioGroupItem
            key={option.value}
            value={option.value}
            aria-label={option.icon === undefined ? undefined : option.label}
            render={(props) => (
              <span
                {...props}
                className={cn(
                  "text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 data-checked:text-foreground relative flex min-w-0 cursor-pointer items-center justify-center text-(length:--text-ui) whitespace-nowrap transition-colors duration-150 outline-none select-none focus-visible:ring-2",
                  pill ? "h-8 rounded-full [&_svg]:size-4" : "h-7 rounded-md [&_svg]:size-4",
                  option.icon === undefined ? "px-2" : "aspect-square",
                )}
              >
                {option.icon ?? <CapText>{option.label}</CapText>}
              </span>
            )}
          />
        ))}
      </RadioGroup>
    </div>
  );
};
