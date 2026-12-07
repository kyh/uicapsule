import type { ReactNode } from "react";
import { cn } from "cn";

/**
 * One auth screen, centred: the form, with an optional lead line above it
 * and a bordered footer for the way out. The page's heading is for screen readers
 * only, so the form is the first thing on screen.
 */
export const AuthPanel = ({
  children,
  className,
  footer,
  lead,
  title,
}: {
  children: ReactNode;
  className?: string;
  footer?: ReactNode;
  lead?: ReactNode;
  title: string;
}) => (
  <div data-slot="auth-panel" className={cn("flex w-full max-w-md flex-col gap-6", className)}>
    <h1 className="sr-only">{title}</h1>
    {lead === undefined ? null : (
      <p className="text-muted-foreground text-center text-sm leading-relaxed text-pretty">
        {lead}
      </p>
    )}
    {children}
    {footer === undefined ? null : (
      <footer className="text-muted-foreground border-t pt-5 text-center text-sm text-balance">
        {footer}
      </footer>
    )}
  </div>
);

export const authLinkClassName =
  "text-foreground hover:text-primary underline underline-offset-4 transition";
