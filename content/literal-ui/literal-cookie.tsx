"use client";

import { Button } from "@base-ui/react/button";
import { cn } from "cn";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import { Grain, OBJECT, Shadow, blob, useControllable, usePress, useSvgIds } from "./literal-core";

type CookieVariant = "all" | "necessary" | "none";

const BITES_MAX = 3;

const DOUGH = blob(
  60,
  58,
  Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2;

    return 44.6 + Math.sin(a * 3) * 0.7 + Math.sin(a * 5 + 1) * 0.4;
  }),
);

const CHIPS = [
  [40, 36, 7.4, 0.2],
  [66, 31, 6, 1.1],
  [86, 50, 7.6, 2.3],
  [55, 55, 7.4, 0.7],
  [31, 62, 6, 1.9],
  [67, 74, 7, 2.8],
  [88, 78, 5.4, 0.4],
  [45, 84, 6.2, 1.4],
  [72, 93, 4.8, 2.1],
] as const;

const chip = (cx: number, cy: number, r: number, turn: number) =>
  blob(cx, cy, [r, r * 0.8, r * 1.02, r * 0.76, r * 0.96, r * 0.82], turn);

const SCALLOPS = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * Math.PI * 2;

  return { cx: 60 + Math.cos(a) * 40, cy: 58 + Math.sin(a) * 40, key: i };
});

const DOCKS = [
  [60, 58],
  [60, 42],
  [60, 74],
  [46, 50],
  [74, 50],
  [46, 66],
  [74, 66],
] as const;

const BITE_AT = [-0.6, 0.55, -1.75];

const bite = (index: number) => {
  const a = BITE_AT[index] ?? 0;

  const point = (r: number, da: number) => ({
    cx: 60 + Math.cos(a + da) * r,
    cy: 58 + Math.sin(a + da) * r,
  });

  return [point(47, -0.22), point(44, 0), point(47, 0.22)];
};

const CRUMBS = [
  [-6, 4, 2.2],
  [3, 8, 1.6],
  [8, 2, 1.9],
  [-2, 12, 1.3],
] as const;

interface CookieOwnProps {
  variant?: CookieVariant;
  bites?: number;
  defaultBites?: number;
  onBitesChange?: (bites: number) => void;
}

type LiteralCookieProps = Omit<Button.Props, keyof CookieOwnProps | "children" | "className"> &
  CookieOwnProps & { className?: string };

const Chocolate = ({ id }: { id: (name: string) => string }) => (
  <>
    <defs>
      <linearGradient id={id("dough")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E3AC66" />
        <stop offset="1" stopColor="#D49A52" />
      </linearGradient>
      <clipPath id={id("dough-clip")}>
        <path d={DOUGH} />
      </clipPath>
    </defs>
    <path d={DOUGH} transform="translate(0 3.5)" fill="#B57A3B" />
    <path d={DOUGH} fill={`url(#${id("dough")})`} />
    <Grain id={id("grain")} clipPath={`url(#${id("dough-clip")})`} color="#8C5A26" opacity={0.55} />
    {CHIPS.map(([cx, cy, r, turn]) => (
      <g key={`${cx}-${cy}`}>
        <path d={chip(cx, cy, r, turn)} fill="#4B291D" />
        <ellipse
          cx={cx - r * 0.25}
          cy={cy - r * 0.3}
          rx={r * 0.35}
          ry={r * 0.22}
          fill="#8A5540"
          opacity={0.8}
        />
      </g>
    ))}
  </>
);

const Biscuit = ({ id }: { id: (name: string) => string }) => (
  <>
    <defs>
      <linearGradient id={id("biscuit")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#F6DEA9" />
        <stop offset="1" stopColor="#ECCC8A" />
      </linearGradient>
      <clipPath id={id("biscuit-clip")}>
        <circle cx={60} cy={58} r={40} />
        {SCALLOPS.map(({ cx, cy, key }) => (
          <circle key={key} cx={cx} cy={cy} r={5.2} />
        ))}
      </clipPath>
    </defs>
    <g transform="translate(0 3.5)" fill="#D2AC66">
      <circle cx={60} cy={58} r={40} />
      {SCALLOPS.map(({ cx, cy, key }) => (
        <circle key={key} cx={cx} cy={cy} r={5.2} />
      ))}
    </g>
    <g fill={`url(#${id("biscuit")})`}>
      <circle cx={60} cy={58} r={40} />
      {SCALLOPS.map(({ cx, cy, key }) => (
        <circle key={key} cx={cx} cy={cy} r={5.2} />
      ))}
    </g>
    <Grain
      id={id("grain")}
      clipPath={`url(#${id("biscuit-clip")})`}
      color="#B98A44"
      opacity={0.45}
    />
    <circle cx={60} cy={59} r={30} fill="none" stroke="#fff" strokeWidth={1.2} opacity={0.5} />
    <circle cx={60} cy={58} r={30} fill="none" stroke="#D9B26C" strokeWidth={1.4} />
    {DOCKS.map(([cx, cy]) => (
      <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={2.1} fill="#BF9550" />
    ))}
  </>
);

const LiteralCookie = ({
  className,
  variant = "all",
  bites,
  defaultBites = 0,
  onBitesChange,
  onClick,
  ...props
}: LiteralCookieProps) => {
  const [eaten, setEaten] = useControllable(bites, defaultBites, onBitesChange);
  const [crumbs, setCrumbs] = useState(0);
  const [scope, press, animate] = usePress();
  const reduce = useReducedMotion() === true;
  const id = useSvgIds();
  const shown = Math.min(Math.max(eaten, 0), BITES_MAX);

  const munch = () => {
    if (variant === "none") {
      setCrumbs((n) => n + 1);
      press();

      return;
    }

    if (shown >= BITES_MAX) {
      setEaten(0);

      if (!reduce) {
        void animate(
          scope.current,
          { scale: [null, 0.7, 1] },
          { damping: 12, stiffness: 300, type: "spring" },
        );
      }

      return;
    }

    setEaten(shown + 1);
    setCrumbs((n) => n + 1);

    if (reduce) {
      press();
    } else {
      void animate(
        scope.current,
        { rotate: [null, -4, 3, 0], scale: [null, 0.94, 1] },
        { duration: 0.32 },
      );
    }
  };

  const lastBite = bite(Math.max(shown - 1, 0))[1] ?? { cx: 60, cy: 58 };
  const origin = variant === "none" ? { cx: 60, cy: 82 } : lastBite;

  return (
    <Button
      data-slot="literal-cookie"
      data-variant={variant}
      data-bites={shown}
      aria-label={
        variant === "none"
          ? "No cookies"
          : `Cookie, ${variant}, ${shown} ${shown === 1 ? "bite" : "bites"} taken`
      }
      className={cn(OBJECT, className)}
      {...props}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) {
          munch();
        }
      }}
    >
      <span ref={scope} className="block size-full">
        <svg viewBox="0 0 120 120" aria-hidden className="size-full overflow-visible">
          {variant !== "none" && <Shadow id={id("shadow")} cy={101} rx={40} ry={6} />}
          <defs>
            <mask id={id("bites")}>
              <rect width="120" height="120" fill="#fff" />
              {Array.from({ length: shown }, (_, i) =>
                bite(i).map(({ cx, cy }) => (
                  <circle key={`${i}-${cx}`} cx={cx} cy={cy} r={i === 1 ? 10.5 : 9.5} fill="#000" />
                )),
              )}
            </mask>
          </defs>
          {variant !== "none" && (
            <g mask={`url(#${id("bites")})`}>
              {variant === "all" ? <Chocolate id={id} /> : <Biscuit id={id} />}
              {Array.from({ length: shown }, (_, i) =>
                bite(i).map(({ cx, cy }) => (
                  <circle
                    key={`rim-${i}-${cx}`}
                    cx={cx}
                    cy={cy}
                    r={(i === 1 ? 10.5 : 9.5) + 2.6}
                    fill={variant === "all" ? "#EFC58A" : "#F8E6BC"}
                    clipPath={`url(#${id(variant === "all" ? "dough-clip" : "biscuit-clip")})`}
                  />
                )),
              )}
            </g>
          )}
          {variant === "none" && (
            <>
              <Shadow id={id("plate-shadow")} cy={95} rx={36} ry={4.5} />
              <ellipse cx={60} cy={88} rx={38} ry={11} fill="#C9C9C3" />
              <ellipse
                cx={60}
                cy={85}
                rx={38}
                ry={11}
                fill="#FAFAF8"
                stroke="#CFCFCA"
                strokeWidth={1.2}
              />
              <ellipse
                cx={60}
                cy={85}
                rx={26}
                ry={7}
                fill="none"
                stroke="#DEDED9"
                strokeWidth={1.2}
              />
              {CRUMBS.map(([dx, dy, r]) => (
                <g key={`${dx}-${dy}`}>
                  <circle cx={60 + dx * 2} cy={81 + dy * 0.7} r={r * 1.9} fill="#C98E48" />
                  <circle
                    cx={60 + dx * 2 - r * 0.4}
                    cy={81 + dy * 0.7 - r * 0.4}
                    r={r * 0.7}
                    fill="#E8BE80"
                  />
                </g>
              ))}
            </>
          )}
          {!reduce &&
            crumbs > 0 &&
            CRUMBS.map(([dx, dy, r], i) => (
              <motion.circle
                key={`${crumbs}-${dx}`}
                cx={origin.cx + dx * 0.6}
                cy={origin.cy}
                r={r}
                fill={variant === "necessary" ? "#E8C783" : "#C98E48"}
                initial={{ opacity: 1, x: 0, y: 0 }}
                animate={{ opacity: 0, x: dx * 1.4, y: [0, -6 - i * 2, 26 + dy] }}
                transition={{ duration: 0.7, ease: "easeIn" }}
              />
            ))}
        </svg>
      </span>
    </Button>
  );
};

export { LiteralCookie };

export type { CookieVariant, LiteralCookieProps };
