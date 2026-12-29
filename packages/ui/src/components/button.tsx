"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";

import { Spinner } from "#/components/spinner.tsx";
import { CapText } from "#/components/cap-text.tsx";
import { triggerHaptic } from "#/lib/haptics.ts";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center text-sm font-normal whitespace-nowrap transition-[color,background-color,border-color,box-shadow,opacity,scale] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.98] data-disabled:pointer-events-none data-disabled:opacity-50 aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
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
          "h-8 gap-1.5 rounded-lg px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8 rounded-lg",
        "icon-lg": "size-9 rounded-lg",
        "icon-round": "size-8 rounded-full",
        "icon-sm": "size-7 rounded-md",
        "icon-xs": "size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        inline: "h-auto gap-1 font-medium",
        lg: "h-9 gap-2 rounded-full px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        "panel-cell":
          "h-full w-8 rounded-none border-l border-foreground/5 [&_svg]:fill-current [&_svg:not([class*='size-'])]:size-3",
        pill: "h-9 gap-1.5 rounded-full px-3",
        sm: "h-7 gap-1 rounded-md px-2 text-(length:--text-ui) has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        snippet: "h-10 gap-2 rounded-lg px-3 text-left whitespace-normal",
        "snippet-tall":
          "h-auto items-start gap-2 rounded-lg px-3 py-2.5 text-left whitespace-normal",
        tile: "h-16 w-full rounded-none border-l lg:w-16",
        xs: "h-6 gap-1 rounded-sm px-2 text-xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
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
