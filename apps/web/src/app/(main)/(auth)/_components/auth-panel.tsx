import type { ReactNode } from "react";
import { Logo } from "@repo/ui/components/logo";
import { cn } from "cn";

/**
 * One auth screen, laid out like an install listing: an icon box beside the
 * heading and description, the form below, and a bordered footer for the way
 * out. Every page under /auth uses it, so they read as one flow.
 */
export const AuthPanel = ({
  children,
  className,
  description,
  footer,
  icon,
  title,
}: {
  children: ReactNode;
  className?: string;
  description?: ReactNode;
  footer?: ReactNode;
  icon?: ReactNode;
  title: ReactNode;
}) => (
  <div data-slot="auth-panel" className={cn("flex w-full max-w-md flex-col gap-8", className)}>
    <header className="flex items-center gap-4">
      <span
        aria-hidden="true"
        className="bg-muted/50 flex size-12 shrink-0 items-center justify-center rounded-xl border sm:size-14"
      >
        {icon ?? <Logo className="text-foreground size-7 sm:size-8" />}
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl leading-tight font-medium text-balance">{title}</h1>
        {description === undefined ? null : (
          <p className="text-muted-foreground text-pretty">{description}</p>
        )}
      </div>
    </header>
    {children}
    {footer === undefined ? null : (
      <footer className="text-muted-foreground border-t pt-5 text-sm text-pretty">{footer}</footer>
    )}
  </div>
);

export const authLinkClassName =
  "text-foreground hover:text-primary underline underline-offset-4 transition";
