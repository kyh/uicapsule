"use client";

import { Button } from "@base-ui/react/button";
import { cn } from "cn";
import { useReducedMotion } from "motion/react";
import { useRef } from "react";

import { OBJECT, usePress, useSvgIds } from "./literal-core";

type ContainerSize = "sm" | "md" | "lg";

const BOX = {
  lg: { dark: "#2340CA", face: ["#5677FF", "#2F51EE"], h: 50, light: "#7A93FF", w: 92 },
  md: { dark: "#1C7560", face: ["#4DBB9B", "#28937A"], h: 40, light: "#7FD3B9", w: 74 },
  sm: { dark: "#B2301E", face: ["#F47459", "#E3452D"], h: 32, light: "#FF9C86", w: 58 },
} as const;

const FLOOR = 100;

interface ContainerOwnProps {
  size?: ContainerSize;
}

type LiteralContainerProps = Omit<
  Button.Props,
  keyof ContainerOwnProps | "children" | "className"
> &
  ContainerOwnProps & { className?: string };

const LiteralContainer = ({ className, size = "md", onClick, ...props }: LiteralContainerProps) => {
  const [scope, press, animate] = usePress();
  const reduce = useReducedMotion() === true;
  const id = useSvgIds();
  const airborne = useRef(false);
  const box = BOX[size];
  const dx = box.w * 0.13;
  const dy = box.w * 0.076;
  const x = 60 - (box.w + dx) / 2;
  const y = FLOOR - box.h;
  const right = x + box.w;
  const ribs = Array.from({ length: Math.floor((box.w - 8) / 4.6) }, (_, i) => x + 5 + i * 4.6);

  const drop = async () => {
    if (reduce) {
      press();

      return;
    }

    const body = scope.current.querySelector("[data-container-body]");
    const shadow = scope.current.querySelector("[data-container-shadow]");

    if (!body || !shadow || airborne.current) {
      return;
    }

    airborne.current = true;

    void animate(
      shadow,
      { opacity: [null, 0.3, 0.9], scaleX: [null, 0.6, 1] },
      { duration: 0.6, times: [0, 0.45, 1] },
    );
    await animate(body, { y: -24 }, { duration: 0.26, ease: [0.2, 0.8, 0.3, 1] });
    await animate(body, { y: 0 }, { duration: 0.2, ease: [0.55, 0, 1, 0.45] });
    await animate(
      body,
      { scaleX: [1.05, 0.98, 1], scaleY: [0.9, 1.03, 1] },
      { duration: 0.34, ease: "easeOut" },
    );
    airborne.current = false;
  };

  return (
    <Button
      data-slot="literal-container"
      data-size={size}
      aria-label={`Shipping container, ${size}`}
      className={cn(OBJECT, className)}
      {...props}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) {
          void drop();
        }
      }}
    >
      <span ref={scope} className="block size-full">
        <svg viewBox="0 0 120 120" aria-hidden className="size-full overflow-visible">
          <defs>
            <linearGradient id={id("face")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={box.face[0]} />
              <stop offset="1" stopColor={box.face[1]} />
            </linearGradient>
            <filter id={id("soft")} x="-50%" y="-200%" width="200%" height="500%">
              <feGaussianBlur stdDeviation={2.4} />
            </filter>
          </defs>
          <ellipse
            data-container-shadow
            cx={60 + dx / 3}
            cy={FLOOR + 1.5}
            rx={(box.w + dx) * 0.52}
            ry={3.4}
            opacity={0.9}
            filter={`url(#${id("soft")})`}
            style={{
              fill: "var(--literal-shadow,rgb(24 24 27/0.22))",
              transformBox: "fill-box",
              transformOrigin: "center",
            }}
          />
          <g data-container-body style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
            <path
              d={`M${x} ${y}L${x + dx} ${y - dy}H${right + dx}L${right} ${y}Z`}
              fill={box.light}
            />
            <path
              d={`M${right} ${y}L${right + dx} ${y - dy}V${FLOOR - dy}L${right} ${FLOOR}Z`}
              fill={box.dark}
            />
            <path
              d={`M${right + dx * 0.35} ${y - dy * 0.15}V${FLOOR - dy * 0.55}M${right + dx * 0.7} ${y - dy * 0.55}V${FLOOR - dy * 0.85}`}
              stroke={box.light}
              strokeWidth={0.9}
              opacity={0.7}
            />
            <rect x={x} y={y} width={box.w} height={box.h} rx={1.5} fill={`url(#${id("face")})`} />
            {ribs.map((rx) => (
              <g key={rx}>
                <rect x={rx} y={y + 3.5} width={2} height={box.h - 7} fill="#fff" opacity={0.2} />
                <rect
                  x={rx + 2}
                  y={y + 3.5}
                  width={1.2}
                  height={box.h - 7}
                  fill="#000"
                  opacity={0.1}
                />
              </g>
            ))}
            <rect x={x} y={y} width={box.w} height={3} fill="#fff" opacity={0.18} />
            <rect x={x} y={FLOOR - 3} width={box.w} height={3} fill="#000" opacity={0.18} />
            {[
              [x + 1, y + 1],
              [right - 4.5, y + 1],
              [x + 1, FLOOR - 4],
              [right - 4.5, FLOOR - 4],
            ].map(([cx = 0, cy = 0]) => (
              <rect
                key={`${cx}-${cy}`}
                x={cx}
                y={cy}
                width={3.5}
                height={3}
                rx={0.6}
                fill="#000"
                opacity={0.35}
              />
            ))}
            <rect
              x={x + box.w * 0.08}
              y={y + box.h * 0.2}
              width={box.w * 0.14}
              height={1.6}
              rx={0.8}
              fill="#fff"
            />
            <rect
              x={x + box.w * 0.08}
              y={y + box.h * 0.2 + 3.2}
              width={box.w * 0.09}
              height={1.6}
              rx={0.8}
              fill="#fff"
            />
            <rect
              x={right - box.w * 0.25}
              y={y + box.h * 0.18}
              width={box.w * 0.15}
              height={box.h * 0.17}
              rx={1}
              fill="#fff"
              opacity={0.92}
            />
            {[0, 1, 2].map((i) => (
              <rect
                key={i}
                x={right - box.w * 0.25}
                y={y + box.h * 0.42 + i * 3.4}
                width={box.w * (i === 1 ? 0.11 : 0.15)}
                height={1.5}
                rx={0.75}
                fill="#fff"
              />
            ))}
          </g>
        </svg>
      </span>
    </Button>
  );
};

export { LiteralContainer };

export type { ContainerSize, LiteralContainerProps };
