"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";

import { Spinner } from "#/components/spinner.tsx";
import { CapText } from "#/components/cap-text.tsx";
import { triggerHaptic } from "#/lib/haptics.ts";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center text-sm font-normal whitespace-nowrap transition-[color,background-color,border-color,box-shadow,opacity,scale] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.98] data-disabled:pointer-events-none data-disabled:opacity-50 aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 control-pad [--icon:--spacing(4)] [&_svg:not([class*='size-'])]:size-(--icon)",
  {
    compoundVariants: [
      { className: "[&>:first-child]:bg-primary", loading: true, variant: "default" },
      { className: "[&>:first-child]:bg-destructive", loading: true, variant: "destructive" },
      { className: "[&>:first-child]:bg-card", loading: true, variant: "outline" },
      { className: "[&>:first-child]:bg-secondary", loading: true, variant: "secondary" },
      { className: "[&>:first-child]:bg-background", loading: true, variant: "ghost" },
      { className: "[&>:first-child]:bg-background", loading: true, variant: "link" },
      { className: "[&>:first-child]:bg-background", loading: true, variant: "link-underline" },
      { className: "[&>:first-child]:bg-background", loading: true, variant: "quiet" },
    ],
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      loading: {
        true: "data-disabled:opacity-100",
      },
      size: {
        default:
          "h-(--h) gap-1.5 rounded-(--r) px-(--pad-label) has-data-[icon=inline-end]:pr-(--pad-icon) has-data-[icon=inline-start]:pl-(--pad-icon) [--h:--spacing(8)] [--px:--spacing(2.25)] [--r:var(--radius-lg)]",
        icon: "size-(--h) rounded-lg [--h:--spacing(8)]",
        "icon-lg": "size-(--h) rounded-lg [--h:--spacing(9)]",
        "icon-round": "size-(--h) rounded-full [--h:--spacing(8)]",
        "icon-sm": "size-(--h) rounded-md [--h:--spacing(7)]",
        "icon-xs": "size-(--h) rounded-sm [--h:--spacing(6)] [--icon:--spacing(3)]",
        inline: "h-auto gap-1 font-medium",
        lg: "h-(--h) gap-2 rounded-(--r) px-(--pad-label) has-data-[icon=inline-end]:pr-(--pad-icon) has-data-[icon=inline-start]:pl-(--pad-icon) [--h:--spacing(9)] [--px:--spacing(3)] [--r:calc(var(--h)/2)]",
        "panel-cell":
          "h-full w-8 rounded-none border-l border-foreground/5 [--icon:--spacing(3)] [&_svg]:fill-current",
        pill: "h-(--h) gap-1.5 rounded-(--r) px-(--pad-label) has-data-[icon=inline-end]:pr-(--pad-icon) has-data-[icon=inline-start]:pl-(--pad-icon) [--h:--spacing(9)] [--px:--spacing(2.5)] [--r:calc(var(--h)/2)]",
        sm: "h-(--h) gap-1 rounded-(--r) px-(--pad-label) has-data-[icon=inline-end]:pr-(--pad-icon) has-data-[icon=inline-start]:pl-(--pad-icon) text-(length:--text-ui) [--h:--spacing(7)] [--icon:--spacing(3.5)] [--px:--spacing(1.75)] [--r:var(--radius-md)]",
        snippet:
          "h-(--h) gap-2 rounded-(--r) px-(--pad-label) has-data-[icon=inline-end]:pr-(--pad-icon) has-data-[icon=inline-start]:pl-(--pad-icon) text-left whitespace-normal [--edge:1px] [--h:--spacing(10)] [--px:--spacing(2.5)] [--r:var(--radius-lg)]",
        "snippet-tall":
          "h-auto items-start gap-2 rounded-lg px-3 py-2.5 text-left whitespace-normal",
        tile: "h-16 w-full rounded-none border-l lg:w-16",
        xs: "h-(--h) gap-1 rounded-(--r) px-(--pad-label) has-data-[icon=inline-end]:pr-(--pad-icon) has-data-[icon=inline-start]:pl-(--pad-icon) text-xs [--h:--spacing(6)] [--icon:--spacing(3)] [--px:--spacing(1.75)] [--r:var(--radius-sm)]",
      },
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-(--surface-primary) hover:bg-[color-mix(in_oklab,var(--primary),var(--background)_12%)]",
        destructive:
          "bg-destructive text-white shadow-(--surface-destructive) hover:bg-[color-mix(in_oklab,var(--destructive),var(--color-black)_10%)] focus-visible:ring-destructive/30 dark:bg-[color-mix(in_oklab,var(--destructive),var(--color-black)_28%)] dark:hover:bg-[color-mix(in_oklab,var(--destructive),var(--color-black)_18%)]",
        field: "bg-muted active:not-aria-[haspopup]:scale-100",
        ghost:
          "hover:bg-foreground/8 hover:text-foreground aria-expanded:bg-foreground/8 aria-expanded:text-foreground dark:hover:bg-foreground/10 dark:aria-expanded:bg-foreground/10",
        link: "text-primary underline-offset-4 hover:underline",
        "link-dotted":
          "text-foreground underline decoration-dotted underline-offset-4 hover:decoration-solid",
        "link-underline": "text-foreground underline decoration-foreground/40 underline-offset-4",
        outline:
          "bg-card shadow-(--surface-outline) hover:text-foreground hover:shadow-(--surface-outline-hover) aria-expanded:text-foreground aria-expanded:shadow-(--surface-outline-hover)",
        quiet:
          "text-muted-foreground hover:bg-foreground/8 hover:text-foreground aria-[current]:bg-foreground/8 aria-[current]:text-foreground aria-expanded:bg-foreground/8 aria-expanded:text-foreground dark:hover:bg-foreground/10 dark:aria-expanded:bg-foreground/10",
        secondary:
          "bg-secondary text-secondary-foreground shadow-(--surface-secondary) hover:bg-[color-mix(in_oklab,var(--secondary),var(--foreground)_4%)]",
        snippet: "group/field border bg-muted hover:bg-accent disabled:cursor-progress",
      },
    },
  },
);

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
  };

const Button = ({
  className,
  variant = "default",
  size = "default",
  loading,
  disabled,
  children,
  onClick,
  ...props
}: ButtonProps) => (
  <ButtonPrimitive
    data-slot="button"
    className={cn(buttonVariants({ className, loading, size, variant }))}
    disabled={loading === true || disabled}
    focusableWhenDisabled={loading}
    aria-busy={loading === true || undefined}
    onClick={(event) => {
      void triggerHaptic(variant === "destructive" ? "warning" : "selection");
      onClick?.(event);
    }}
    {...props}
  >
    {loading === true && (
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 grid place-items-center rounded-[inherit]"
      >
        <Spinner className="size-4" />
      </span>
    )}
    <CapText>{children}</CapText>
  </ButtonPrimitive>
);

export { Button, buttonVariants };

export { Button as ButtonPrimitive } from "@base-ui/react/button";
