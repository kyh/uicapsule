"use client";

import { useMemo, createContext, use, useEffect, useState } from "react";
import type { ComponentProps } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { ChevronLeft, ChevronRight, Video } from "lucide-react";
import { motion, useAnimation, useReducedMotion } from "motion/react";
import { cn } from "cn";

const SCREEN_WIDTH = 560;
const SCREEN_HEIGHT = 400;

export type PipCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

type Side = "left" | "right";

type Placement =
  | { corner: PipCorner; type: "corner" }
  | { side: Side; tucked: boolean; type: "edge"; y: number };

interface Geometry {
  bottom: number;
  height: number;
  left: number;
  peek: number;
  right: number;
  top: number;
  width: number;
}

const CORNERS: readonly PipCorner[] = ["top-left", "top-right", "bottom-left", "bottom-right"];

const FLICK_VELOCITY = 900;

const measure = (width: number, margin: number, peek: number) => {
  const height = Math.round((width * 2) / 3);

  return {
    bottom: SCREEN_HEIGHT - height - margin,
    height,
    left: margin,
    peek,
    right: SCREEN_WIDTH - width - margin,
    top: margin,
    width,
  } satisfies Geometry;
};

const cornerPoint = (corner: PipCorner, geometry: Geometry) => ({
  x: corner.endsWith("left") ? geometry.left : geometry.right,
  y: corner.startsWith("top") ? geometry.top : geometry.bottom,
});

const resolve = (placement: Placement, geometry: Geometry, tuck: boolean) => {
  if (placement.type === "corner") {
    return cornerPoint(placement.corner, geometry);
  }

  const y = Math.min(geometry.bottom, Math.max(geometry.top, placement.y));
  const tucked = tuck && placement.tucked;

  if (placement.side === "left") {
    return { x: tucked ? -(geometry.width - geometry.peek) : geometry.left, y };
  }

  return { x: tucked ? SCREEN_WIDTH - geometry.peek : geometry.right, y };
};

interface Vector {
  x: number;
  y: number;
}

const nearestCorner = (point: Vector, geometry: Geometry, fallback: PipCorner) => {
  let nearest = fallback;
  let best = Number.POSITIVE_INFINITY;

  for (const corner of CORNERS) {
    const candidate = cornerPoint(corner, geometry);
    const distance = (candidate.x - point.x) ** 2 + (candidate.y - point.y) ** 2;

    if (distance < best) {
      best = distance;
      nearest = corner;
    }
  }

  return nearest;
};

interface Release {
  current: Placement;
  defaultCorner: PipCorner;
  geometry: Geometry;
  momentum: number;
  offset: Vector;
  tuck: boolean;
  velocity: Vector;
}

const land = ({ current, defaultCorner, geometry, momentum, offset, tuck, velocity }: Release) => {
  const start = resolve(current, geometry, tuck);

  const projected = {
    x: start.x + offset.x + velocity.x * momentum,
    y: start.y + offset.y + velocity.y * momentum,
  };

  const thrownLeft =
    projected.x < -geometry.width * 0.35 ||
    (velocity.x < -FLICK_VELOCITY && projected.x < geometry.left);

  const thrownRight =
    projected.x > SCREEN_WIDTH - geometry.width * 0.65 ||
    (velocity.x > FLICK_VELOCITY && projected.x > geometry.right);

  if (tuck && (thrownLeft || thrownRight)) {
    return {
      side: thrownLeft ? "left" : "right",
      tucked: true,
      type: "edge",
      y: projected.y,
    } satisfies Placement;
  }

  return {
    corner: nearestCorner(projected, geometry, defaultCorner),
    type: "corner",
  } satisfies Placement;
};

const springFor = (placement: Placement, bounce: number, duration: number) => {
  if (placement.type === "corner") {
    return { bounce, duration, type: "spring" as const };
  }

  return {
    bounce: Math.max(0, bounce + (placement.tucked ? -0.08 : 0.03)),
    duration: Math.max(0.1, duration - 0.05),
    type: "spring" as const,
  };
};

interface CallTileProps {
  accent: string;
  avatar: number;
  initials: string;
  name: string;
  reduced: boolean;
}

const CallTile = ({ accent, avatar, initials, name, reduced }: CallTileProps) => (
  <>
    <div className="absolute inset-0 bg-[#ff985a]" />
    <motion.svg
      aria-hidden
      className="absolute inset-0 size-full"
      viewBox="0 0 150 100"
      animate={reduced ? undefined : { rotate: [-5, 6, -5], y: [0, 5, 0] }}
      transition={{ duration: 4, repeat: Infinity }}
    >
      <ellipse cx="75" cy="110" rx="55" ry="70" fill="#7d5ec1" />
      <path
        fill="#fff0cd"
        d="M38 53Q10 15 40 4L62 21Q75 18 91 21Q125 -10 122 30L112 57Q108 87 74 86Q36 84 38 53"
      />
      <path
        fill="#533834"
        d="M38 57Q5 11 39 4L58 22Q40 36 38 57M90 22Q146 -22 112 58Q107 38 90 22"
      />
      <circle cx="57" cy="45" r="4" />
      <circle cx="93" cy="45" r="4" />
      <motion.ellipse
        cx="75"
        cy="66"
        rx="9"
        fill="#472529"
        animate={{ ry: reduced ? 4 : [3, 8, 5, 10, 3] }}
        transition={{ duration: 1.25, repeat: Infinity }}
      />
      <ellipse cx="75" cy="55" rx="10" ry="7" fill="#261b19" />
      <text x="75" y="100" textAnchor="middle" fill="#fff" fontSize={avatar * 0.22}>
        {initials}
      </text>
    </motion.svg>
    <div className="absolute bottom-1.5 left-2 flex max-w-[calc(100%-2rem)] items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-white">
      <Video className="size-3 shrink-0" />
      <span className="truncate text-[10px] font-medium">{name}</span>
    </div>
    <motion.div className="absolute right-2 bottom-1.5 flex items-end gap-[2px]" aria-hidden>
      {[0, 1, 2].map((bar) => (
        <motion.span
          key={bar}
          className="w-[3px] rounded-full"
          style={{ backgroundColor: accent }}
          animate={reduced ? { height: 6 + bar * 2 } : { height: [3, 9 + bar * 2, 4, 8, 3] }}
          transition={
            reduced
              ? { duration: 0 }
              : { duration: 0.9 + bar * 0.2, ease: "easeInOut", repeat: Infinity }
          }
        />
      ))}
    </motion.div>
  </>
);

const TuckTab = ({ side }: { side: Side }) => (
  <div
    className={cn(
      "absolute inset-y-0 flex items-center bg-black/30",
      side === "left" ? "right-0 pr-1" : "left-0 pl-1",
    )}
  >
    {side === "left" ? (
      <ChevronRight className="size-4 text-white/80" />
    ) : (
      <ChevronLeft className="size-4 text-white/80" />
    )}
  </div>
);

export interface PipWindowProps {
  /** Color of the speaking indicator bars. */
  accent?: string;
  /** Spring bounce of the corner snap; tucking is a touch firmer, untucking a touch livelier. */
  bounce?: number;
  /** Corner the window starts in. Read on mount only. */
  defaultCorner?: PipCorner;
  /** Spring duration of the corner snap, in seconds. */
  duration?: number;
  /** Instruction line on the whiteboard. Empty hides it. */
  hint?: string;
  /** Avatar initials. */
  initials?: string;
  /** Gap between the window and the screen edges, in px. */
  margin?: number;
  /** Seconds of release velocity projected forward to pick the landing spot. */
  momentum?: number;
  /** Caller name in the window's caption. */
  name?: string;
  /** Width of the tab left on screen when tucked, in px. */
  peek?: number;
  /** Whether throwing the window off a side edge tucks it. */
  tuck?: boolean;
  /** Window width in px; height follows at 3:2. */
  width?: number;
}

const PipWindowContext = createContext<Required<Omit<PipWindowProps, "hint">> | null>(null);

const usePipWindow = () => {
  const context = use(PipWindowContext);

  if (!context) {
    throw new Error("PipWindow parts must be used within PipWindow.");
  }

  return context;
};

export const PipWindow = ({
  children,
  accent = "#00d492",
  bounce = 0.32,
  defaultCorner = "bottom-right",
  duration = 0.55,
  hint = "Flick to a corner or tuck against an edge",
  initials = "M",
  margin = 14,
  momentum = 0.18,
  name = "Mochi",
  peek = 26,
  tuck = true,
  width = 150,
  className,
  ...props
}: PipWindowProps & Omit<ComponentProps<"div">, keyof PipWindowProps>) => {
  const context = useMemo(
    () => ({
      accent,
      bounce,
      defaultCorner,
      duration,
      initials,
      margin,
      momentum,
      name,
      peek,
      tuck,
      width,
    }),
    [accent, bounce, defaultCorner, duration, initials, margin, momentum, name, peek, tuck, width],
  );

  return (
    <div
      {...props}
      data-slot="pip-window"
      className={cn(
        "relative overflow-hidden w-[560px] h-[400px] rounded-2xl bg-[#fdfbf5] shadow-xl",
        className,
      )}
    >
      <PipWindowContext value={context}>
        {children ?? (
          <>
            <PipWindowBackdrop />
            <PipWindowPlayer />
          </>
        )}

        {hint && (
          <p className="pointer-events-none absolute inset-x-0 bottom-3 truncate px-6 text-center text-xs text-[#635282]">
            {hint}
          </p>
        )}
      </PipWindowContext>
    </div>
  );
};

export const PipWindowBackdrop = ({ className, children, ...props }: ComponentProps<"div">) => (
  <div {...props} data-slot="pip-window-backdrop" className={cn("absolute inset-0", className)}>
    {children ?? (
      <>
        <svg aria-hidden viewBox="0 0 560 400" className="absolute size-full">
          <defs>
            <pattern id="pip-grid" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="8" cy="8" r=".9" fill="#ded6da" />
            </pattern>
          </defs>
          <rect width="560" height="400" fill="url(#pip-grid)" />
          <g
            stroke="#473855"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3"
            fill="none"
          >
            <path d="M86 123Q139 75 199 148L186 121M199 148L168 145M345 204Q405 215 440 152L420 163M440 152L439 174" />
            <g transform="rotate(-7 270 200)">
              <path d="M187 182L261 103L354 182H339V285H203V182Z" fill="#ffbd69" />
              <path d="M239 285V234C239 183 302 183 302 234V285" fill="#534065" />
              <path d="M176 180L261 93L369 181L360 193L261 114L186 194Z" fill="#ee795d" />
              <path d="M185 286H355" />
            </g>
            <path
              d="M90 252C65 229 55 266 73 268C55 287 88 306 95 277L145 264C160 285 179 252 161 248C183 228 146 213 144 239Z"
              fill="white"
            />
          </g>
        </svg>
        <div className="absolute top-14 left-10 -rotate-6 font-serif text-2xl text-[#54455f] italic">
          More shade?
        </div>
        <div className="absolute top-16 right-12 rotate-6 bg-[#e5d5fc] p-4 text-lg font-medium text-[#492c5e] shadow-sm">
          Room for two
        </div>
      </>
    )}
  </div>
);

export const PipWindowPlayer = ({
  className,
  children,
  style,
  ...props
}: ComponentProps<"button">) => {
  const {
    accent,
    bounce,
    defaultCorner,
    duration,
    initials,
    margin,
    momentum,
    name,
    peek,
    tuck,
    width,
  } = usePipWindow();

  const controls = useAnimation();

  const [placement, setPlacement] = useState<Placement>({
    corner: defaultCorner,
    type: "corner",
  });

  const reduced = useReducedMotion() ?? false;
  const geometry = measure(width, margin, peek);
  const tucked = tuck && placement.type === "edge" && placement.tucked ? placement.side : null;

  useEffect(() => {
    void controls.start({
      ...resolve(placement, measure(width, margin, peek), tuck),
      transition: reduced ? { duration: 0 } : springFor(placement, bounce, duration),
    });
  }, [bounce, controls, duration, margin, peek, placement, reduced, tuck, width]);

  const settle = (offset: Vector, velocity: Vector) => {
    setPlacement(
      land({ current: placement, defaultCorner, geometry, momentum, offset, tuck, velocity }),
    );
  };

  const untuck = () => {
    if (placement.type === "edge" && tucked) {
      setPlacement({ ...placement, tucked: false });
    }
  };

  return (
    <ButtonPrimitive
      {...props}
      data-slot="pip-window-player"
      type="button"
      aria-label={props["aria-label"] ?? (tucked ? "Restore call" : "Move call window")}
      onClick={(event) => {
        props.onClick?.(event);

        if (!event.defaultPrevented) {
          untuck();
        }
      }}
      style={{ height: geometry.height, width: geometry.width, ...style }}
      className={cn(
        "absolute top-0 left-0 cursor-grab overflow-hidden rounded-2xl shadow-2xl shadow-black/30 ring-1 ring-white/20 active:cursor-grabbing",
        className,
      )}
      render={
        <motion.button
          drag
          dragMomentum={false}
          dragElastic={0.12}
          initial={resolve(placement, geometry, tuck)}
          animate={controls}
          onDragEnd={(_, info) => {
            settle(info.offset, info.velocity);
          }}
        />
      }
    >
      {children ?? (
        <CallTile
          accent={accent}
          avatar={Math.round(geometry.height * 0.48)}
          initials={initials}
          name={name}
          reduced={reduced}
        />
      )}
      {tucked && <TuckTab side={tucked} />}
    </ButtonPrimitive>
  );
};
