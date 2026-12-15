"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { useWebHaptics } from "web-haptics/react";

import { Spinner } from "#/components/spinner.tsx";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center rounded-full bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    compoundVariants: [
      { className: "[&>:first-child]:[background:inherit]", loading: true, variant: "default" },
      { className: "[&>:first-child]:bg-destructive/10", loading: true, variant: "destructive" },
      { className: "[&>:first-child]:[background:inherit]", loading: true, variant: "outline" },
      { className: "[&>:first-child]:bg-secondary", loading: true, variant: "secondary" },
      { className: "[&>:first-child]:bg-background", loading: true, variant: "ghost" },
      { className: "[&>:first-child]:bg-background", loading: true, variant: "link" },
    ],
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      loading: {
        true: "disabled:opacity-100",
      },
      size: {
        default:
          "h-9 gap-2 px-4 py-2 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-9",
        "icon-lg": "size-10",
        "icon-sm": "size-8",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        lg: "h-10 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        sm: "h-8 gap-1 px-2.5 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5",
        xs: "h-6 gap-1 px-2 text-xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
      },
      variant: {
        default:
          "bg-primary [background-image:linear-gradient(var(--button-tint,transparent),var(--button-tint,transparent)),var(--button-primary-gradient)] text-primary-foreground shadow-(--button-primary-shadow) hover:[--button-tint:var(--button-primary-hover)]",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        ghost:
          "hover:bg-foreground/8 hover:text-foreground aria-expanded:bg-foreground/8 aria-expanded:text-foreground dark:hover:bg-foreground/10 dark:aria-expanded:bg-foreground/10",
        link: "text-primary underline-offset-4 hover:underline",
        outline:
          "bg-card [background-image:linear-gradient(var(--button-tint,transparent),var(--button-tint,transparent)),var(--button-outline-gradient)] shadow-(--button-outline-shadow) hover:text-foreground hover:[--button-tint:var(--button-outline-hover)] aria-expanded:text-foreground aria-expanded:[--button-tint:var(--button-outline-hover)]",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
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
}: ButtonProps) => {
  const { trigger } = useWebHaptics();

  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ className, loading, size, variant }))}
      disabled={loading === true || disabled}
      focusableWhenDisabled={loading}
      aria-busy={loading === true || undefined}
      onClick={(event) => {
        void trigger(variant === "destructive" ? "warning" : "selection");
        onClick?.(event);
      }}
      {...props}
    >
      {loading === true && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 grid place-items-center rounded-full"
        >
          <Spinner className="size-4" />
        </span>
      )}
      {children}
    </ButtonPrimitive>
  );
};

export { Button, buttonVariants };

export { Button as ButtonPrimitive } from "@base-ui/react/button";
