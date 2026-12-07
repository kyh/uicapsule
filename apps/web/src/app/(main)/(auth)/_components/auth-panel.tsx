import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@repo/ui/components/logo";
import { cn } from "cn";

/**
 * One auth screen, centred: the logo on top, the title with an optional lead
 * line under it, the form, and a footer for the way out.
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
  <div data-slot="auth-panel" className={cn("flex w-full max-w-sm flex-col gap-8", className)}>
    <header className="flex flex-col items-center gap-6 text-center">
      <Link
        href="/"
        aria-label="UICapsule home"
        className="focus-visible:ring-ring/50 rounded-lg outline-none focus-visible:ring-3"
      >
        <Logo aria-hidden="true" className="text-foreground size-12" />
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight text-balance">{title}</h1>
        {lead === undefined ? null : (
          <p className="text-muted-foreground text-sm leading-relaxed text-pretty">{lead}</p>
        )}
      </div>
    </header>
    {children}
    {footer === undefined ? null : (
      <footer className="text-muted-foreground text-center text-sm text-balance">{footer}</footer>
    )}
  </div>
);

export const authLinkClassName =
  "text-foreground hover:text-primary underline underline-offset-4 transition";
