"use client";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";

import { cn } from "cn";

const Slider = ({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  ...props
}: SliderPrimitive.Root.Props) => {
  const values = value ?? defaultValue;
  const thumbCount = Array.isArray(values) ? values.length : 1;

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      className={cn(
        "relative flex w-full touch-none items-center select-none data-[disabled]:opacity-50 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-44 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col",
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Control
        data-slot="slider-control"
        className="relative flex w-full grow items-center data-[orientation=vertical]:h-full data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col"
      >
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="bg-muted relative grow overflow-hidden rounded-full data-[orientation=horizontal]:h-1.5 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1.5"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-indicator"
            className="bg-primary absolute data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full"
          />
        </SliderPrimitive.Track>
        {Array.from({ length: thumbCount }, (_, index) => (
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            key={index}
            index={index}
            className="ring-ring/50 block h-4 w-6 shrink-0 rounded-full bg-white shadow-(--surface-outline) transition-shadow has-focus-visible:ring-3 dark:bg-foreground data-disabled:pointer-events-none"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
};

const sliderThumbVariants = cva("outline-none", {
  variants: {
    variant: {
      edge: "h-full w-px bg-foreground/10 after:absolute after:bottom-0 after:h-2 after:w-px after:bg-foreground/70 has-focus-visible:ring-2 has-focus-visible:ring-ring",
      hidden: "size-px opacity-0",
      swatch:
        "h-6 w-4 cursor-ew-resize rounded-sm border-2 border-white shadow-md has-focus-visible:ring-2 has-focus-visible:ring-ring",
    },
  },
});

/** The thumb of a slider built from parts: a range's `edge`, a `swatch` of the picked colour, or `hidden` where the row draws its own. */
const SliderThumb = ({
  className,
  variant,
  ...props
}: SliderPrimitive.Thumb.Props &
  Required<Pick<VariantProps<typeof sliderThumbVariants>, "variant">>) => (
  <SliderPrimitive.Thumb className={cn(sliderThumbVariants({ variant }), className)} {...props} />
);

/** The filled part of a slider that is a whole row. */
const SliderFill = ({ className, ...props }: SliderPrimitive.Indicator.Props) => (
  <SliderPrimitive.Indicator className={cn("h-full bg-foreground/10", className)} {...props} />
);

export { Slider, SliderFill, SliderThumb };

export { Slider as SliderPrimitive } from "@base-ui/react/slider";
