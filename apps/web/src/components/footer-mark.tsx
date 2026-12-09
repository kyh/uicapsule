"use client";

import { useEffect, useRef, useState } from "react";
import { noop } from "@tanstack/react-query";

type Point = readonly [x: number, y: number];

const OUTLINES: readonly (readonly Point[])[] = [
  [
    [217, 342.015],
    [289.932, 299.978],
    [289.932, 641.94],
    [347.068, 674.877],
    [347.068, 267.035],
    [420, 225],
    [420, 801],
    [217, 683.988],
  ],
  [
    [513.5, 171],
    [550, 192.025],
    [550, 833.972],
    [513.5, 855],
    [477, 833.972],
    [477, 192.025],
  ],
  [
    [607, 225],
    [809.996, 342.168],
    [809.993, 534.035],
    [737.064, 576.072],
    [737.064, 384.064],
    [679.929, 351.133],
    [679.929, 674.875],
    [810, 599.894],
    [809.996, 683.986],
    [607, 801],
  ],
];

const VIEW = { height: 350, width: 3600, x: 513.5 - 1800, y: 100 } as const;

const pathOf = (outline: readonly Point[]) => `M${outline.map(([x, y]) => `${x},${y}`).join("L")}Z`;

const PATHS = OUTLINES.map(pathOf);

const CORNER = 8;

const TICK = 7;

interface Dimension {
  from: Point;
  label: string;
  to: Point;
  witnesses: readonly (readonly [Point, Point])[];
}

const DIMENSIONS: readonly Dimension[] = [
  {
    from: [217, 180],
    label: "203",
    to: [420, 180],
    witnesses: [
      [
        [217, 328],
        [217, 168],
      ],
      [
        [420, 212],
        [420, 168],
      ],
    ],
  },
  {
    from: [477, 140],
    label: "73",
    to: [550, 140],
    witnesses: [
      [
        [477, 180],
        [477, 128],
      ],
      [
        [550, 180],
        [550, 128],
      ],
    ],
  },
  {
    from: [607, 180],
    label: "203",
    to: [810, 180],
    witnesses: [
      [
        [607, 212],
        [607, 168],
      ],
      [
        [810, 328],
        [810, 168],
      ],
    ],
  },
  {
    from: [172, 342],
    label: "342",
    to: [172, 684],
    witnesses: [
      [
        [204, 342],
        [160, 342],
      ],
      [
        [204, 684],
        [160, 684],
      ],
    ],
  },
];

const ANGLE = { at: [810, 342], radius: 64 } as const;

const polar = (radius: number, degrees: number) => {
  const radians = (degrees * Math.PI) / 180;

  return [
    ANGLE.at[0] + radius * Math.cos(radians),
    ANGLE.at[1] + radius * Math.sin(radians),
  ] as const;
};

const DimensionLine = ({ from: [x1, y1], to: [x2, y2], label, witnesses }: Dimension) => {
  const vertical = x1 === x2;
  const [labelX, labelY] = vertical ? [x1 - 14, (y1 + y2) / 2] : [(x1 + x2) / 2, y1 - 10];

  return (
    <g>
      {witnesses.map(([[ax, ay], [bx, by]]) => (
        <line key={`${ax},${ay}`} x1={ax} y1={ay} x2={bx} y2={by} className="footer-mark-witness" />
      ))}
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      {[
        [x1, y1],
        [x2, y2],
      ].map(([x = 0, y = 0]) => (
        <line key={`${x},${y}`} x1={x - TICK} y1={y + TICK} x2={x + TICK} y2={y - TICK} />
      ))}
      <text
        x={labelX}
        y={labelY}
        textAnchor="middle"
        transform={vertical ? `rotate(-90 ${labelX} ${labelY})` : undefined}
      >
        {label}
      </text>
    </g>
  );
};

const useSeen = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const element = ref.current;

    if (element === null || !("IntersectionObserver" in window)) {
      setSeen(true);

      return noop;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  return { ref, seen };
};

/** The UICapsule mark under the footer as a wireframe loader would draw it, with its drafting measurements, cut off by the page's bottom edge. It traces itself in from the top centre once it scrolls into view. */
export const FooterMark = () => {
  const { ref, seen } = useSeen();

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-draw-skip
      data-seen={seen}
      className="footer-mark pointer-events-none relative h-32 overflow-hidden select-none lg:h-56"
    >
      <div className="footer-mark-field" />
      <div className="footer-mark-probe" />
      <svg
        className="footer-mark-drawing absolute inset-0 size-full"
        viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
        preserveAspectRatio="xMidYMin slice"
        fill="none"
      >
        <g className="footer-mark-outline">
          {PATHS.map((d) => (
            <path key={d} d={d} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        <mask id="footer-mark-heads" maskUnits="userSpaceOnUse" {...VIEW}>
          {PATHS.map((d) => (
            <path key={d} d={d} pathLength={100} className="footer-mark-head" />
          ))}
        </mask>
        <g className="footer-mark-heads" mask="url(#footer-mark-heads)">
          {PATHS.map((d) => (
            <path key={d} d={d} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        <g className="footer-mark-corners">
          {OUTLINES.flat().map(([x, y]) => (
            <rect
              key={`${x},${y}`}
              x={x - CORNER / 2}
              y={y - CORNER / 2}
              width={CORNER}
              height={CORNER}
            />
          ))}
        </g>
        <g className="footer-mark-measures max-lg:hidden">
          {DIMENSIONS.map((dimension) => (
            <DimensionLine key={dimension.from.join(",")} {...dimension} />
          ))}
          <line
            x1={ANGLE.at[0] + 12}
            y1={ANGLE.at[1]}
            x2={ANGLE.at[0] + 96}
            y2={ANGLE.at[1]}
            className="footer-mark-witness"
          />
          <line
            x1={ANGLE.at[0]}
            y1={ANGLE.at[1]}
            x2={polar(96, 30)[0]}
            y2={polar(96, 30)[1]}
            className="footer-mark-witness"
          />
          <path
            d={`M${polar(ANGLE.radius, 0).join(",")}A${ANGLE.radius},${ANGLE.radius} 0 0 1 ${polar(ANGLE.radius, 30).join(",")}`}
          />
          <text x={polar(84, 15)[0]} y={polar(84, 15)[1] + 6}>
            30°
          </text>
        </g>
      </svg>
    </div>
  );
};
