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
 * remounts the radios to move it; the pill stays mounted and still slides.
 */
export const SegmentedControl = <Value extends string>({
  className,
  label,
  labelId,
  options,
  value,
  onChange,
}: {
  className?: string;
  label?: string;
  labelId?: string;
  options: readonly Segment<Value>[];
  value: Value | null;
  onChange: (value: Value) => void;
}) => {
  const [chosen, setChosen] = useState(value);
  const [generation, setGeneration] = useState(0);
  const index = options.findIndex((option) => option.value === value);

  if (value !== chosen) {
    setChosen(value);
    setGeneration((current) => current + 1);
  }

  return (
    <div data-slot="segmented-control" className={cn("relative shrink-0", className)}>
      <span
        aria-hidden
        className={cn(
          "bg-foreground/8 dark:bg-foreground/12 absolute inset-y-0 left-0 rounded-md transition-[translate,opacity] duration-200 ease-out-quint",
          index === -1 && "opacity-0",
        )}
        style={{
          translate: `${Math.max(0, index) * 100}% 0`,
          width: `calc(100% / ${options.length})`,
        }}
      />
      <RadioGroup
        key={generation}
        aria-label={label}
        aria-labelledby={labelId}
        value={value}
        className="auto-cols-fr grid-flow-col gap-0"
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
                  "text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 data-checked:text-foreground relative flex h-7 min-w-0 cursor-pointer items-center justify-center rounded-md text-[13px] whitespace-nowrap transition-colors duration-150 outline-none select-none focus-visible:ring-2 [&_svg]:size-4",
                  option.icon === undefined ? "px-2" : "w-7",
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
