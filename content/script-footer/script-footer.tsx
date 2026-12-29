"use client";

import { createContext, use, useCallback } from "react";
import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { motion } from "motion/react";
import { cn } from "cn";

import { usePen } from "./use-pen";
import type { Pen } from "./use-pen";
import { CUEWELL } from "./wordmark";
import type { Wordmark } from "./wordmark";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;700&family=Homemade+Apple&display=swap";

const FOCUS_RING =
  "rounded-[4px] outline-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)";

export interface ScriptFooterLinkItem {
  badge?: string;
  /** Seconds into the index; the timecode runs to it with the ink. */
  cue?: number;
  href: string;
  label: string;
}

export interface ScriptFooterColumn {
  heading: string;
  links: ScriptFooterLinkItem[];
}

export const FOOTER_COLUMNS: ScriptFooterColumn[] = [
  {
    heading: "Product",
    links: [
      { badge: "New", cue: 12.5, href: "#browse", label: "Browse Shows" },
      { cue: 47, href: "#dashboard", label: "Dashboard" },
      { cue: 88.25, href: "#pricing", label: "Pricing" },
      { cue: 131.5, href: "#request", label: "Request Coverage" },
    ],
  },
  {
    heading: "Developers",
    links: [
      { cue: 204.75, href: "#docs", label: "Documentation" },
      { cue: 266, href: "#api", label: "API Reference" },
    ],
  },
  {
    heading: "Company",
    links: [
      { cue: 318.5, href: "#about", label: "About" },
      { cue: 402.25, href: "#terms", label: "Terms of Service" },
      { cue: 455, href: "#privacy", label: "Privacy Policy" },
    ],
  },
];

const ScriptFooterContext = createContext<Pen | null>(null);

const useScriptFooter = () => {
  const pen = use(ScriptFooterContext);

  if (!pen) {
    throw new Error("ScriptFooter parts must be used within ScriptFooter.");
  }

  return pen;
};

/** The handwritten wordmark. It writes itself on scroll and again on hover. */
export const ScriptFooterWordmark = ({
  className,
  href = "#",
  ...props
}: Omit<ComponentProps<"a">, "children">) => {
  const { letters, markRef, rewrite, wordmark } = useScriptFooter();

  return (
    <a
      href={href}
      aria-label={wordmark.label}
      {...props}
      data-slot="script-footer-wordmark"
      className={cn("block w-(--wordmark) max-w-full", FOCUS_RING, className)}
      onFocus={(event) => {
        props.onFocus?.(event);

        if (event.currentTarget.matches(":focus-visible")) {
          rewrite();
        }
      }}
      onPointerEnter={(event) => {
        props.onPointerEnter?.(event);

        if (event.pointerType === "mouse") {
          rewrite();
        }
      }}
    >
      <span ref={markRef} className="block">
        <svg
          aria-hidden
          viewBox={`0 0 ${wordmark.width} ${wordmark.height}`}
          fill="currentColor"
          className="block h-auto w-full overflow-visible"
        >
          <motion.path d={letters} />
        </svg>
      </span>
    </a>
  );
};

/** A link the ink can run to. */
export const ScriptFooterLink = ({
  badge,
  cue = 0,
  className,
  children,
  ...props
}: Omit<ScriptFooterLinkItem, "href" | "label"> & ComponentProps<"a">) => {
  const { active, point, register, release } = useScriptFooter();
  const id = props.href ?? "";

  const labelRef = useCallback(
    (element: HTMLSpanElement | null) => (element ? register(id, { cue, element }) : undefined),
    [cue, id, register],
  );

  return (
    <a
      {...props}
      data-slot="script-footer-link"
      data-active={active === id ? "" : undefined}
      className={cn(
        "relative inline-flex items-center justify-center gap-2 text-(--muted) transition-colors duration-150 after:absolute after:-inset-x-2 after:-inset-y-1.5 hover:text-(--ink) data-active:text-(--ink)",
        FOCUS_RING,
        className,
      )}
      onBlur={(event) => {
        props.onBlur?.(event);
        release();
      }}
      onFocus={(event) => {
        props.onFocus?.(event);

        if (event.currentTarget.matches(":focus-visible")) {
          point(id);
        }
      }}
      onPointerEnter={(event) => {
        props.onPointerEnter?.(event);
        point(id);
      }}
      onPointerLeave={(event) => {
        props.onPointerLeave?.(event);
        release(event.pointerType);
      }}
    >
      <span ref={labelRef}>{children}</span>
      {badge !== undefined && (
        <span
          data-slot="script-footer-badge"
          className="rounded bg-[color-mix(in_oklab,var(--accent)_10%,transparent)] px-1.5 py-0.5 text-[10px] leading-none text-(--accent)"
        >
          {badge}
        </span>
      )}
    </a>
  );
};

export const ScriptFooterColumns = ({
  columns = FOOTER_COLUMNS,
  className,
  ...props
}: Omit<ComponentProps<"nav">, "children"> & { columns?: ScriptFooterColumn[] }) => (
  <nav
    aria-label="Footer"
    {...props}
    data-slot="script-footer-columns"
    className={cn("grid w-full max-w-3xl gap-12 sm:grid-cols-3 sm:gap-8 lg:gap-24", className)}
  >
    {columns.map(({ heading, links }) => (
      <div key={heading} className="flex flex-col gap-4">
        <h2 className="text-xs font-bold tracking-widest uppercase">{heading}</h2>
        <ul className="flex flex-col gap-3 text-sm">
          {links.map(({ label, ...link }) => (
            <li key={label}>
              <ScriptFooterLink {...link}>{label}</ScriptFooterLink>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </nav>
);

/** The scrawled sign-off. While the wordmark is being written, pressing it skips to the end. */
export const ScriptFooterSkip = ({ className, ...props }: ComponentProps<typeof Button>) => {
  const { skip, writing } = useScriptFooter();

  return (
    <Button
      {...props}
      data-slot="script-footer-skip"
      disabled={!writing}
      focusableWhenDisabled
      className={cn(
        "cursor-pointer px-2 font-['Homemade_Apple',cursive] text-2xl text-(--ink) italic transition-opacity duration-300 select-none active:scale-98 data-disabled:cursor-default data-disabled:opacity-35 data-disabled:active:scale-100",
        FOCUS_RING,
        className,
      )}
      onClick={skip}
    />
  );
};

const ScriptFooterInk = ({ showTimecode }: { showTimecode: boolean }) => {
  const { layerRef, riderText, riderX, riderY, riding, underline } = useScriptFooter();

  return (
    <div
      ref={layerRef}
      aria-hidden
      data-slot="script-footer-ink"
      className="pointer-events-none absolute inset-0 z-10"
    >
      <svg className="absolute inset-0 size-full overflow-visible" fill="currentColor">
        <motion.path d={underline} />
      </svg>
      <motion.span
        style={{ x: riderX, y: riderY }}
        className={cn(
          "absolute top-0 left-0 rounded bg-[color-mix(in_oklab,var(--accent)_10%,var(--paper))] px-1.5 py-1 text-[10px] leading-none text-(--accent) tabular-nums transition-opacity",
          riding && showTimecode ? "opacity-100 duration-100" : "opacity-0 duration-500",
        )}
      >
        {riderText}
      </motion.span>
    </div>
  );
};

interface ScriptFooterOwnProps {
  /** Pen strokes to write; each is a list of points the pen passes through. */
  wordmark?: Wordmark;
  href?: string;
  tagline?: string;
  columns?: ScriptFooterColumn[];
  /** The scrawl above the legal line; it doubles as the skip button. */
  signoff?: string;
  legal?: string;
  ink?: string;
  paper?: string;
  accent?: string;
  /** Wordmark width in pixels. */
  size?: number;
  /** Pen width, as a multiple of the wordmark's own. */
  weight?: number;
  /** How much thinner sideways strokes get, 0 to 1. */
  contrast?: number;
  /** How ragged the ink edge is, 0 to 1. */
  roughness?: number;
  /** Seconds the wordmark takes to write. */
  duration?: number;
  /** Shows the running timecode at the pen tip. */
  showTimecode?: boolean;
  /** Runs the ink through a few links by itself until someone points at one. */
  autoplay?: boolean;
  /** Seconds between autoplay moves. */
  pace?: number;
}

export type ScriptFooterProps = ScriptFooterOwnProps &
  Omit<ComponentProps<"footer">, keyof ScriptFooterOwnProps>;

/** A site footer signed by hand: one pen writes the wordmark and underlines what you point at. */
export const ScriptFooter = ({
  wordmark = CUEWELL,
  href = "#",
  tagline = "The timestamp index for developers. Build seamless auto-skip experiences for intros, outros, and recaps.",
  columns = FOOTER_COLUMNS,
  signoff = "skip the filler",
  legal = "© 2026 Cuewell Inc. All rights reserved.",
  ink = "#171717",
  paper = "#fafafa",
  accent = "#0068d6",
  size = 300,
  weight = 1,
  contrast = 0.35,
  roughness = 0.4,
  duration = 2.6,
  showTimecode = true,
  autoplay = false,
  pace = 1.4,
  className,
  style,
  children,
  ...props
}: ScriptFooterProps) => {
  const pen = usePen({ autoplay, contrast, duration, pace, roughness, weight, wordmark });

  const colors: Record<`--${string}`, string> = {
    "--accent": accent,
    "--ink": ink,
    "--muted": `color-mix(in oklab, ${ink} 66%, ${paper})`,
    "--paper": paper,
    "--wordmark": `${size}px`,
  };

  return (
    <footer
      {...props}
      data-slot="script-footer"
      className={cn(
        "relative w-full bg-(--paper) font-['Geist_Mono',ui-monospace,monospace] text-(--ink) antialiased",
        className,
      )}
      style={{ ...colors, ...style }}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <ScriptFooterContext value={pen}>
        <div className="mx-auto flex max-w-5xl flex-col items-center px-6 py-16 text-center">
          {children ?? (
            <>
              <ScriptFooterWordmark href={href} />
              <p className="mt-12 mb-12 max-w-lg text-sm leading-relaxed text-pretty text-(--muted)">
                {tagline}
              </p>
              <ScriptFooterColumns columns={columns} />
              <hr className="mt-16 mb-8 w-full border-t border-[color-mix(in_oklab,var(--ink)_12%,var(--paper))]" />
              {signoff !== "" && <ScriptFooterSkip>{signoff}</ScriptFooterSkip>}
              <p className="mt-6 text-[10px] tracking-widest text-(--muted) uppercase">{legal}</p>
            </>
          )}
        </div>
        <ScriptFooterInk showTimecode={showTimecode} />
      </ScriptFooterContext>
    </footer>
  );
};
