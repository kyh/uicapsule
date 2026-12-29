"use client";

import { useId } from "react";
import { cn } from "cn";

const scatter = (index: number, salt: number) => {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43_758.5453;

  return value - Math.floor(value);
};

const STARS = Array.from({ length: 110 }, (_, index) => ({
  key: index,
  opacity: 0.2 + scatter(index, 3) * 0.7,
  radius: 0.5 + scatter(index, 4) ** 3 * 1.4,
  x: scatter(index, 1) * 1600,
  y: scatter(index, 2) ** 1.4 * 460,
}));

const HILLS = [
  {
    d: "M0 690C140 640 250 560 390 580S610 690 740 650 930 520 1080 548 1290 680 1410 650 1540 600 1600 610V1000H0Z",
    opacity: 0.34,
  },
  {
    d: "M0 800C190 740 320 700 480 728S780 830 960 790 1260 690 1420 724 1560 770 1600 760V1000H0Z",
    opacity: 0.4,
  },
];

const CARRIAGES = [0, 1, 2, 3, 4, 5];
const WINDOWS = [0, 1, 2, 3, 4, 5, 6];

interface DuskSceneProps {
  bottom: string;
  className?: string;
  /** CSS offset of the railway from the top. */
  line: string;
  /** Seconds the train takes to cross, 0 parks it. */
  crossing: number;
  top: string;
}

/** Stars, ridges and a lit train on a viaduct, so the glass has edges and lights to bend. */
export const DuskScene = ({ bottom, className, crossing, line, top }: DuskSceneProps) => {
  const id = useId().replaceAll(/[^\w-]/gu, "");

  return (
    <div
      aria-hidden
      className={cn("absolute inset-0 overflow-hidden", className)}
      style={{ backgroundImage: `linear-gradient(180deg, ${top}, ${bottom})` }}
    >
      <style>
        {`@keyframes ${id}-cross { from { transform: translateX(calc(-100% - 40px)) } to { transform: translateX(calc(100vw + 40px)) } }`}
      </style>
      <svg
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        {STARS.map(({ key, opacity, radius, x, y }) => (
          <circle key={key} cx={x} cy={y} r={radius} fill="#dbe8f7" opacity={opacity} />
        ))}
        <path
          d="M1262 108A44 44 0 1 0 1288 176A36 36 0 1 1 1262 108Z"
          fill="#e6edf6"
          opacity="0.9"
        />
        {HILLS.map(({ d, opacity }) => (
          <path key={d} d={d} fill={top} opacity={opacity} />
        ))}
      </svg>
      <div className="absolute inset-x-0" style={{ top: line }}>
        <svg className="absolute inset-x-0 top-0 h-[430px] w-full">
          <defs>
            <pattern id={`${id}-arch`} width="112" height="430" patternUnits="userSpaceOnUse">
              <path
                d="M0 0H112V430H102V74A46 46 0 0 0 10 74V430H0Z"
                fill={top}
                fillOpacity="0.82"
              />
              <path d="M0 5H112" stroke="#8ba3bd" strokeOpacity="0.4" strokeWidth="1.5" />
              <path
                d="M10 74A46 46 0 0 1 102 74"
                fill="none"
                stroke="#8ba3bd"
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />
            </pattern>
            <linearGradient id={`${id}-fade`} x2="0" y2="1">
              <stop offset="0.45" stopColor="white" />
              <stop offset="1" stopColor="black" />
            </linearGradient>
            <mask id={`${id}-mist`}>
              <rect width="100%" height="100%" fill={`url(#${id}-fade)`} />
            </mask>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-arch)`} mask={`url(#${id}-mist)`} />
        </svg>
        <svg
          viewBox="0 0 900 34"
          className="absolute bottom-0 left-0 h-[34px] w-[900px]"
          style={{
            animation: crossing > 0 ? `${id}-cross ${crossing}s linear infinite` : undefined,
            animationDelay: `${crossing * -0.42}s`,
            transform: "translateX(24vw)",
          }}
        >
          {CARRIAGES.map((carriage) => (
            <g key={carriage} transform={`translate(${carriage * 150} 0)`}>
              <path d="M4 4H146V30H4Z" fill="#18222d" />
              <path d="M4 4H146" stroke="#6d8298" strokeWidth="1.5" />
              {WINDOWS.map((window) => (
                <rect
                  key={window}
                  x={13 + window * 18.4}
                  y="10"
                  width="13"
                  height="9"
                  rx="1.5"
                  fill="#ffd694"
                  opacity={(carriage * 7 + window) % 5 === 0 ? 0.35 : 0.95}
                />
              ))}
              <path d="M146 26H154" stroke="#18222d" strokeWidth="3" />
            </g>
          ))}
        </svg>
      </div>
      <div
        className="absolute inset-x-0 bottom-0 h-1/2"
        style={{ backgroundImage: `linear-gradient(0deg, ${bottom}, transparent)` }}
      />
    </div>
  );
};
