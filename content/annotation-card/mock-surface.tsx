import { motion, useReducedMotion } from "motion/react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

const FIX = { bounce: 0.22, type: "spring", visualDuration: 0.55 } as const;
const STILL = { duration: 0 } as const;

const KEY_ROWS = [
  { count: 10, id: "top", inset: "0em" },
  { count: 9, id: "home", inset: "0.95em" },
  { count: 7, id: "bottom", inset: "2.8em" },
];

const LINKS = [
  { badge: "12", label: "Inbox" },
  { badge: "3", label: "Projects" },
  { badge: "", label: "Library" },
  { badge: "8", label: "Team" },
];

const Keyboard = () => (
  <div className="absolute inset-x-0 bottom-0 flex h-[13.4em] flex-col gap-[0.6em] border-t border-white/6 bg-[#130c27] px-[0.6em] pt-[0.8em]">
    {KEY_ROWS.map(({ count, id, inset }) => (
      <div key={id} className="flex gap-[0.35em]" style={{ paddingInline: inset }}>
        {Array.from({ length: count }, (_, index) => (
          <span key={`${id}-${index}`} className="h-[2.2em] flex-1 rounded-[0.35em] bg-[#221839]" />
        ))}
      </div>
    ))}
    <div className="flex gap-[0.35em]">
      <span className="h-[2.2em] w-[4em] rounded-[0.35em] bg-[#1a1230]" />
      <span className="h-[2.2em] flex-1 rounded-[0.35em] bg-[#221839]" />
      <span className="h-[2.2em] w-[4em] rounded-[0.35em] bg-[#1a1230]" />
    </div>
  </div>
);

const Page = () => (
  <div className="absolute inset-0 flex flex-col gap-[1em] px-[1.2em] pt-[4em]">
    <div className="h-[7em] rounded-[0.9em] bg-[#160e2b]" />
    <div className="h-[0.8em] w-3/5 rounded-full bg-[#1d1436]" />
    <div className="h-[0.8em] w-4/5 rounded-full bg-[#170f2c]" />
    <div className="h-[9em] rounded-[0.9em] bg-[#120b24]" />
  </div>
);

export interface SurfaceFixes {
  /** The drawer is back inside the viewport. */
  overflow: boolean;
  /** The primary button clears the keyboard. */
  covered: boolean;
  /** The banner no longer mixes through gray. */
  muddy: boolean;
}

interface MockSurfaceProps {
  fixes: SurfaceFixes;
  /** Height in pixels. It shrinks to fit short viewports. */
  size?: number;
  /** Seconds to wait before a fix lands, so the card can fold away first. */
  fixDelay?: number;
  children?: ReactNode;
}

export const MockSurface = ({
  fixes,
  size = 640,
  fixDelay = 0,
  children,
  className,
  style,
  ...props
}: MockSurfaceProps & Omit<ComponentProps<"div">, keyof MockSurfaceProps>) => {
  const isReduced = useReducedMotion() ?? false;

  const landing = (fixed: boolean) => (isReduced ? STILL : { ...FIX, delay: fixed ? fixDelay : 0 });

  const panelX = fixes.overflow ? "-7.4em" : "0em";

  return (
    <div
      data-slot="mock-surface"
      className={cn(
        "relative h-[40em] w-[20em] shrink-0 font-[Outfit,ui-sans-serif,system-ui,sans-serif] text-white antialiased",
        className,
      )}
      style={{ fontSize: `calc(min(${size}px, 82dvh) / 40)`, ...style }}
      {...props}
    >
      <div
        aria-hidden
        className="absolute inset-0 overflow-hidden rounded-[2.4em] bg-[#0a0517] shadow-[0_30px_80px_rgba(0,0,0,0.55)]"
      >
        <Page />

        <motion.div
          className="absolute inset-0 bg-[#05020c]"
          initial={false}
          animate={{ opacity: fixes.overflow ? 0.45 : 0.7 }}
          transition={landing(fixes.overflow)}
        />

        <motion.div
          className="absolute top-0 bottom-0 left-0 w-[23.6em] bg-[#110a22]"
          initial={false}
          animate={{ x: panelX }}
          transition={landing(fixes.overflow)}
        >
          <div className="absolute inset-x-0 top-0 h-[8.5em] bg-[linear-gradient(90deg,#4c2d78_20%,#5a5663_58%,#5f7f80_100%)]" />
          <motion.div
            className="absolute inset-x-0 top-0 h-[8.5em] bg-[linear-gradient(90deg,#7c3aed_20%,#3b82f6_62%,#67e8f9_100%)]"
            initial={false}
            animate={{ clipPath: fixes.muddy ? "inset(0% 0% 0% 0%)" : "inset(0% 100% 0% 0%)" }}
            transition={{
              ...landing(fixes.muddy),
              bounce: 0,
              visualDuration: isReduced ? 0 : 0.8,
            }}
          />
          <div className="absolute end-[1.2em] top-[13.6em] flex flex-col">
            {LINKS.map(({ badge, label }) => (
              <span key={label} className="flex h-[2.5em] items-center justify-end">
                {badge !== "" && (
                  <span className="rounded-full bg-white/8 px-[0.7em] py-[0.2em] text-[0.75em] font-medium text-[#a39bb5] tabular-nums">
                    {badge}
                  </span>
                )}
              </span>
            ))}
          </div>
        </motion.div>

        <div className="absolute inset-x-0 top-0 flex h-[2.4em] items-center justify-between px-[1.7em] text-[0.8em] font-medium text-white/85">
          <span className="tabular-nums">9:41</span>
          <span className="flex h-[0.8em] w-[1.5em] rounded-[0.25em] border border-white/60 p-[0.1em]">
            <span className="w-3/4 rounded-[0.1em] bg-white/85" />
          </span>
        </div>

        <div className="absolute top-[6.6em] left-[1.3em] size-[3.8em] rounded-full border-[0.25em] border-[#110a22] bg-[#2b2145]" />
        <div className="absolute top-[8.95em] left-[5.8em] h-[0.6em] w-[6em] rounded-full bg-white/22" />

        <div className="absolute top-[11em] left-[1.3em] flex h-[2.3em] w-[13.4em] items-center rounded-[0.6em] bg-[#0a0517] px-[0.8em] ring-1 ring-[#6d4fc2]">
          <span className="text-[0.9em] text-white/85">des</span>
          <span className="ms-[0.1em] h-[1.1em] w-px animate-pulse bg-white motion-reduce:animate-none" />
        </div>

        <div className="absolute top-[13.6em] left-[1.3em] flex flex-col">
          {LINKS.map(({ label }) => (
            <span key={label} className="flex h-[2.5em] items-center gap-[0.8em] text-white/75">
              <span className="size-[1.1em] rounded-[0.3em] border border-white/25" />
              <span className="text-[0.9em]">{label}</span>
            </span>
          ))}
        </div>

        <motion.div
          className="absolute top-[25.6em] left-[1.3em] flex h-[2.6em] w-[13.4em] items-center justify-center rounded-[0.7em] bg-[#e9e4f5] font-semibold text-[#0e081f]"
          initial={false}
          animate={{ y: fixes.covered ? "-1.95em" : "0em" }}
          transition={landing(fixes.covered)}
        >
          <span className="text-[0.9em]">New project</span>
        </motion.div>

        <Keyboard />

        <div className="pointer-events-none absolute inset-0 rounded-[2.4em] ring-1 ring-white/10 ring-inset" />
      </div>

      <div
        aria-hidden
        className="pointer-events-none absolute top-[2.4em] left-[20em] h-[24.2em] w-[4em] overflow-hidden"
      >
        <motion.div
          className="h-full w-[3.6em] rounded-e-[0.6em] border border-s-0 border-dashed border-[#e11d48]/70 bg-[repeating-linear-gradient(135deg,rgba(225,29,72,0.16)_0_0.35em,rgba(225,29,72,0.04)_0.35em_0.9em)]"
          initial={false}
          animate={{ opacity: fixes.overflow ? 0 : 1, x: fixes.overflow ? "-3.7em" : "0em" }}
          transition={landing(fixes.overflow)}
        />
      </div>

      {children}
    </div>
  );
};
