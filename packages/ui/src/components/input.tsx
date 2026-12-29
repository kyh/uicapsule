import { Input as InputPrimitive } from "@base-ui/react/input";

import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";

import { cn } from "cn";

const inputVariants = cva(
  "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
  {
    defaultVariants: { size: "default", variant: "default" },
    variants: {
      size: { default: "", sm: "h-7 text-sm" },
      variant: {
        default: "",
        "inset-label": "h-13 bg-card pt-6 pb-2 dark:bg-card",
        solid: "bg-background dark:bg-background",
      },
    },
  },
);

type InputProps = Omit<InputPrimitive.Props, "size"> & VariantProps<typeof inputVariants>;

const Input = ({ className, size, variant, ...props }: InputProps) => (
  <InputPrimitive
    data-slot="input"
    className={cn(inputVariants({ size, variant }), className)}
    {...props}
  />
);

const bareInputVariants = cva(
  "min-w-0 bg-transparent outline-none placeholder:text-muted-foreground",
  {
    variants: {
      align: { end: "text-right", start: "text-left" },
      uppercase: { true: "uppercase" },
      variant: {
        code: "h-6.5 flex-1 text-xs text-ellipsis transition-colors duration-150 focus:text-foreground aria-invalid:text-destructive",
        filter: "text-sm",
        row: "h-6.5 flex-1 text-right text-ellipsis transition-colors duration-150 focus:text-foreground",
        search:
          "text-base text-ellipsis placeholder:text-muted-foreground/70 md:text-xl [&::-webkit-search-cancel-button]:hidden",
        value:
          "rounded-sm bg-foreground/10 px-1.25 py-1 text-right text-xs leading-4.5 text-foreground",
      },
    },
  },
);

/** An input with no box of its own, for a row or a bar that already draws one. */
const BareInput = ({
  align,
  className,
  uppercase,
  variant,
  ...props
}: InputPrimitive.Props &
  VariantProps<typeof bareInputVariants> &
  Required<Pick<VariantProps<typeof bareInputVariants>, "variant">>) => (
  <InputPrimitive
    data-slot="bare-input"
    className={cn(bareInputVariants({ align, uppercase, variant }), className)}
    {...props}
  />
);

export { BareInput, Input };
