"use client";

import { Toast } from "@base-ui/react/toast";
import { cn } from "cn";
import { motion, useReducedMotion } from "motion/react";

import { Grain, useSvgIds } from "./literal-core";
import { TOAST } from "./literal-toast";
import type { ToastVariant } from "./literal-toast";

const asVariant = (type: string | undefined) => {
  const variant: ToastVariant = type === "success" || type === "error" ? type : "default";

  return variant;
};

const W = 256;

const H = 184;

const CRUST =
  "M26 184Q13 184 13 171V76Q1 70 1 49Q1 8 57 4Q128 -1 199 4Q255 8 255 49Q255 70 243 76V171Q243 184 230 184Z";

const CRUMB =
  "M35 174Q24 174 24 163V69Q12 64 12 49Q12 17 61 14Q128 9 195 14Q244 17 244 49Q244 64 232 69V163Q232 174 221 174Z";

const PORES = [
  [52, 38, 3],
  [96, 27, 2.2],
  [158, 30, 2.6],
  [205, 44, 3.2],
  [40, 92, 2.4],
  [218, 88, 2.2],
  [36, 140, 3],
  [74, 158, 2.2],
  [128, 162, 2.8],
  [180, 156, 2.1],
  [214, 132, 2.6],
  [120, 40, 1.6],
] as const;

const CHAR = [
  [70, 52, 26, 14],
  [188, 70, 20, 12],
  [60, 132, 22, 12],
  [176, 146, 30, 13],
] as const;

const EMBERS = [
  [28, 110, 1.8],
  [232, 118, 1.5],
  [118, 176, 1.6],
  [150, 10, 1.3],
] as const;

const STEAM = ["M98 -6q-6-7 0-14t0-14", "M128 -10q-6-7.5 0-15t0-15", "M158 -6q-6-7 0-14t0-14"];

const Slice = ({ variant }: { variant: ToastVariant }) => {
  const reduce = useReducedMotion() === true;
  const id = useSvgIds();
  const tone = TOAST[variant];
  const burnt = variant === "error";

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden
      className="absolute inset-0 size-full overflow-visible drop-shadow-[0_10px_18px_rgb(0_0_0/0.18)]"
    >
      <defs>
        <linearGradient id={id("crust")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tone.crust[0]} />
          <stop offset="1" stopColor={tone.crust[1]} />
        </linearGradient>
        <radialGradient id={id("crumb")} cx="0.5" cy="0.5" r="0.75">
          <stop offset="0" stopColor={burnt ? tone.crumb[1] : tone.crumb[0]} />
          <stop offset="1" stopColor={burnt ? tone.crumb[0] : tone.crumb[1]} />
        </radialGradient>
        <radialGradient id={id("char")}>
          <stop offset="0" stopColor="#0B0807" stopOpacity={0.9} />
          <stop offset="0.6" stopColor="#120D0C" stopOpacity={0.55} />
          <stop offset="1" stopColor="#1A1312" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={id("butter")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF8CF" />
          <stop offset="1" stopColor="#F5D85E" />
        </linearGradient>
        <clipPath id={id("crust-clip")}>
          <path d={CRUST} />
        </clipPath>
        <clipPath id={id("crumb-clip")}>
          <path d={CRUMB} />
        </clipPath>
      </defs>
      {!reduce && (
        <g className="[[data-behind]_&]:hidden">
          {STEAM.map((d, i) => (
            <motion.path
              key={d}
              d={d}
              fill="none"
              stroke={burnt ? "#6B6460" : "#D9D2C6"}
              strokeWidth={burnt ? 5 : 3.5}
              strokeLinecap="round"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: [0, burnt ? 0.7 : 0.8, 0], y: [8, -6, -18] }}
              transition={{
                delay: 0.25 + i * 0.12,
                duration: 1.6,
                ease: "easeOut",
                repeat: burnt ? 2 : 0,
              }}
            />
          ))}
        </g>
      )}
      <path d={CRUST} transform="translate(0 4)" fill={tone.edge} />
      <path d={CRUST} fill={`url(#${id("crust")})`} />
      <Grain
        id={id("crust-grain")}
        clipPath={`url(#${id("crust-clip")})`}
        color={tone.grain}
        opacity={0.35}
        seed={7}
        width={W}
        height={H}
      />
      <path d={CRUMB} fill={`url(#${id("crumb")})`} />
      <Grain
        id={id("crumb-grain")}
        clipPath={`url(#${id("crumb-clip")})`}
        color={tone.grain}
        opacity={0.4}
        width={W}
        height={H}
      />
      {PORES.map(([cx, cy, r]) => (
        <ellipse
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          rx={r}
          ry={r * 0.6}
          fill={tone.pore}
          opacity={0.9}
        />
      ))}
      {burnt && (
        <>
          {CHAR.map(([cx, cy, rx, ry]) => (
            <ellipse
              key={`${cx}-${cy}`}
              cx={cx}
              cy={cy}
              rx={rx * 1.6}
              ry={ry * 1.6}
              fill={`url(#${id("char")})`}
            />
          ))}
          <path
            d={CRUST}
            fill="none"
            strokeWidth={2}
            style={{ stroke: "var(--literal-char-rim,#5C4A45)" }}
          />
          {EMBERS.map(([cx, cy, r]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#FF7A3D" opacity={0.8} />
          ))}
        </>
      )}
      {variant === "success" && (
        <g transform="rotate(-12 204 142)">
          <path d="M186 150Q182 162 190 164Q196 165 195 156" fill="#F5D85E" opacity={0.85} />
          <rect x={186} y={128} width={34} height={26} rx={6} fill="#E9C640" />
          <rect x={186} y={125} width={34} height={26} rx={6} fill={`url(#${id("butter")})`} />
          <rect x={191} y={129} width={12} height={3} rx={1.5} fill="#fff" opacity={0.7} />
        </g>
      )}
    </svg>
  );
};

const ROOT = cn(
  "[--gap:0.6rem] [--peek:0.75rem] [--scale:calc(max(0,1-(var(--toast-index)*0.06)))] [--shrink:calc(1-var(--scale))] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))]",
  "absolute right-0 bottom-0 left-0 z-[calc(1000-var(--toast-index))] h-[var(--height)] w-full origin-bottom select-none",
  "[transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))]",
  "after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
  "data-expanded:h-[var(--toast-height)] data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]",
  "data-limited:opacity-0 data-starting-style:[transform:translateY(130%)_rotate(-7deg)] data-ending-style:opacity-0 [&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(130%)_rotate(5deg)]",
  "data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))] data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))] data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
  "[transition:transform_0.55s_cubic-bezier(0.34,1.45,0.64,1),opacity_0.45s,height_0.15s] data-ending-style:[transition:transform_0.4s_cubic-bezier(0.55,0,0.75,0.2),opacity_0.4s] motion-reduce:[transition:opacity_0.2s]",
);

const TEXT = {
  default: { body: "text-[#3B2A1A]", muted: "text-[#6E5636]" },
  error: { body: "text-[#F6EADC]", muted: "text-[#CDB8A4]" },
  success: { body: "text-[#3A2008]", muted: "text-[#5E3A14]" },
} satisfies Record<ToastVariant, { body: string; muted: string }>;

const ToastList = () => {
  const { toasts } = Toast.useToastManager();

  return toasts.map((toast) => {
    const variant = asVariant(toast.type);

    return (
      <Toast.Root key={toast.id} toast={toast} data-variant={variant} className={ROOT}>
        <Slice variant={variant} />
        <Toast.Content
          className={cn(
            "relative flex h-[150px] flex-col items-center justify-center gap-0.5 px-8 pt-7 pb-5 text-center transition-opacity duration-120 data-behind:opacity-0 data-expanded:opacity-100",
            TEXT[variant].body,
          )}
        >
          <Toast.Title className="text-sm leading-snug font-semibold text-balance" />
          <Toast.Description
            className={cn("line-clamp-2 text-xs leading-snug text-balance", TEXT[variant].muted)}
          />
          <Toast.Close
            aria-label="Dismiss"
            className="absolute top-3.5 right-4.5 grid size-6 place-items-center rounded-full opacity-70 outline-hidden transition-[opacity,background-color] hover:bg-current/10 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-current"
          >
            <svg viewBox="0 0 16 16" aria-hidden className="size-3">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
              />
            </svg>
          </Toast.Close>
        </Toast.Content>
      </Toast.Root>
    );
  });
};

type LiteralToasterProps = Omit<Toast.Viewport.Props, "className" | "children"> & {
  className?: string;
  container?: HTMLElement | null;
};

const LiteralToaster = ({ className, container, ...props }: LiteralToasterProps) => (
  <Toast.Portal container={container}>
    <Toast.Viewport
      data-slot="literal-toaster"
      className={cn(
        "fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-1/2 z-50 w-[208px] -translate-x-1/2 outline-hidden",
        className,
      )}
      {...props}
    >
      <ToastList />
    </Toast.Viewport>
  </Toast.Portal>
);

interface LiteralToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
}

const useLiteralToast = () => {
  const manager = Toast.useToastManager();

  return ({ title, description, variant = "default" }: LiteralToastOptions) =>
    manager.add({ description, title, type: variant });
};

const LiteralToastProvider = Toast.Provider;

export { LiteralToastProvider, LiteralToaster, useLiteralToast };

export type { LiteralToastOptions, LiteralToasterProps };
