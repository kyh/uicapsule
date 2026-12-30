import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "cn";

const textareaVariants = cva(
  "flex field-sizing-content w-full bg-transparent text-base outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
  {
    defaultVariants: { variant: "default" },
    variants: {
      variant: {
        default:
          "min-h-16 rounded-md border border-input px-2.5 py-2 shadow-xs transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        prompt: "resize-none px-4 pt-3.5 pb-2 leading-6",
      },
    },
  },
);

/** A text field that grows with its words. `prompt` has no box of its own, for a composer that already draws one. */
const Textarea = ({
  className,
  variant,
  ...props
}: ComponentProps<"textarea"> & VariantProps<typeof textareaVariants>) => (
  <textarea
    data-slot="textarea"
    className={cn(textareaVariants({ variant }), className)}
    {...props}
  />
);

export { Textarea };
