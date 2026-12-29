"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";

import { cn } from "cn";

const Switch = ({ className, ...props }: SwitchPrimitive.Root.Props) => (
  <SwitchPrimitive.Root
    data-slot="switch"
    className={cn(
      "peer focus-visible:ring-ring/50 inline-flex h-[18px] w-[33px] p-0.5 shrink-0 items-center rounded-full outline-none transition-[background-color,box-shadow] focus-visible:ring-3 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-checked:bg-primary data-unchecked:bg-input dark:data-unchecked:bg-input",
      className,
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb
      data-slot="switch-thumb"
      className={cn(
        "bg-background pointer-events-none block size-3.5 rounded-full shadow-sm transition-transform data-checked:translate-x-[15px] data-unchecked:translate-x-0 dark:data-checked:bg-primary-foreground dark:data-unchecked:bg-foreground",
      )}
    />
  </SwitchPrimitive.Root>
);

export { Switch };
