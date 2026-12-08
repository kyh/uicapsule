import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRightIcon } from "lucide-react";
import { cn } from "cn";

/**
 * One auth screen: an optional title and lead, the form, then a stack of
 * plain links under it. Sign-in hides its title; consent and error show theirs.
 */
export const AuthPanel = ({
  asides,
  children,
  className,
  lead,
  title,
  titleHidden = false,
}: {
  asides?: ReactNode;
  children: ReactNode;
  className?: string;
  lead?: ReactNode;
  title: string;
  titleHidden?: boolean;
}) => (
  <div data-slot="auth-panel" className={cn("flex w-full max-w-[300px] flex-col gap-8", className)}>
    {titleHidden && lead === undefined ? (
      <h1 className="sr-only">{title}</h1>
    ) : (
      <header className="flex flex-col gap-2 text-center">
        <h1
          className={cn(
            "text-xl font-medium tracking-tight text-balance",
            titleHidden && "sr-only",
          )}
        >
          {title}
        </h1>
        {lead === undefined ? null : (
          <p className="text-muted-foreground text-sm leading-relaxed text-pretty">{lead}</p>
        )}
      </header>
    )}
    {children}
    {asides === undefined ? null : (
      <div className="flex flex-col items-center gap-4 text-sm">{asides}</div>
    )}
  </div>
);

/** A link or text button in the stack under an auth form. */
export const authAsideClassName =
  "text-foreground inline-flex h-auto items-center gap-1 p-0 text-sm font-normal transition hover:opacity-70 hover:no-underline active:scale-[0.97]";

/** A link in the stack under an auth form, marked with an up-right arrow. */
export const AuthLink = ({ children, href }: { children: ReactNode; href: string }) => (
  <Link href={href} className={authAsideClassName}>
    {children}
    <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
  </Link>
);

/** The one pill action of an auth screen, in foreground on background. */
export const authButtonClassName =
  "bg-foreground text-background hover:bg-foreground/85 h-11 w-full font-normal [&>:first-child]:bg-foreground";

/** The glassy outlined surface of a field or a list on an auth screen. */
export const authSurfaceClassName =
  "bg-foreground/[0.03] inset-ring-foreground/30 rounded-2xl inset-ring backdrop-blur-xl";
