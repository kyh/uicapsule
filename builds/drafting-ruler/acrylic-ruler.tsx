import type { ReactNode } from "react";
import { motion, useTransform } from "motion/react";

import type { RulerBody } from "./ruler-geometry";
import { INCH, RULER_HEIGHT } from "./ruler-geometry";
import type { Ruler } from "./use-ruler";

const metricTick = (millimetre: number) => {
  if (millimetre % 10 === 0) {
    return 0.62;
  }

  return millimetre % 5 === 0 ? 0.42 : 0.22;
};

const imperialTick = (sixteenth: number) => {
  if (sixteenth % 16 === 0) {
    return 0.72;
  }

  if (sixteenth % 8 === 0) {
    return 0.48;
  }

  if (sixteenth % 4 === 0) {
    return 0.32;
  }

  return sixteenth % 2 === 0 ? 0.24 : 0.16;
};

const range = (count: number) => Array.from({ length: count + 1 }, (_, index) => index);

const Scale = ({
  bottom = false,
  count,
  divisions,
  size,
  step,
  tick,
  unit,
}: {
  bottom?: boolean;
  count: number;
  divisions: number;
  size: number;
  step: number;
  tick: (index: number) => number;
  unit: string;
}) => {
  const all = range(count * divisions);
  const base = bottom ? RULER_HEIGHT * size : 0;
  const up = bottom ? -1 : 1;

  const path = (major: boolean) =>
    all
      .filter((index) => (index % divisions === 0) === major)
      .map(
        (index) =>
          `M${(index * step * size).toFixed(2)} ${String(base)}v${(up * tick(index) * size).toFixed(2)}`,
      )
      .join("");

  const labelY = base + up * (tick(0) + 0.24) * size;

  return (
    <>
      <path d={path(false)} strokeWidth="1" />
      <path d={path(true)} strokeWidth="1.6" />
      <g className="fill-slate-800 stroke-none font-semibold" fontSize={size * 0.265}>
        {range(count).map((label) => (
          <text
            key={label}
            x={label * divisions * step * size}
            y={labelY}
            dominantBaseline="central"
            textAnchor="middle"
          >
            {label}
          </text>
        ))}
      </g>
      <text
        x={(all.length - 1) * step * size + size * (bottom ? 0.36 : 0.42)}
        y={bottom ? labelY + size * 0.42 : labelY}
        dominantBaseline="central"
        fontSize={size * 0.2}
        className="fill-slate-500 stroke-none font-bold"
      >
        {unit}
      </text>
    </>
  );
};

/** The acrylic itself: what lies beneath it, frosted and bent, then the printing on top. */
export const AcrylicRuler = ({
  beneath,
  body,
  engraving,
  frost,
  model,
  ruler,
  tint,
  unit,
}: {
  beneath: ReactNode;
  body: RulerBody;
  engraving: string;
  frost: number;
  model: string;
  ruler: Ruler;
  tint: string;
  unit: number;
}) => {
  const { angle, from, drawn, lift, x, y } = ruler;
  const width = body.length * unit;
  const height = RULER_HEIGHT * unit;

  const bend = useTransform(() => {
    const shift = 2.5 + lift.get() * 7;

    return `translate(${String(width / 2)}px, ${String(height / 2 - shift)}px) scale(1.018) rotate(${String(-angle.get())}deg) translate(${String(-x.get() * unit)}px, ${String(-y.get() * unit)}px)`;
  });

  const sheen = useTransform(
    () =>
      `translateX(${String((x.get() * 0.05 + angle.get() * 0.012 + 0.2) * width)}px) skewX(-24deg)`,
  );

  const span = useTransform(() => {
    const start = from.get();
    const end = drawn.get();

    return `translateX(${String((body.zero + Math.min(start, end)) * unit + width / 2)}px) scaleX(${String(Math.abs(end - start) * unit)})`;
  });

  const drawing = ruler.pencilState?.drawing === true;

  return (
    <div
      data-slot="drafting-ruler-acrylic"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[4px]"
      style={{ backgroundColor: tint }}
    >
      <div className="absolute inset-0" style={{ filter: `blur(${String(frost * 3.2)}px)` }}>
        <motion.div className="absolute top-0 left-0 size-0" style={{ transform: bend }}>
          {beneath}
        </motion.div>
      </div>
      <div
        className="absolute inset-0"
        style={{ backgroundColor: tint, opacity: 0.42 + frost * 0.42 }}
      />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_50px,rgb(255_255_255/0.32)_50px_53px)] opacity-50" />
      <motion.div
        className="absolute inset-y-0 left-0 w-[34%] bg-linear-to-r from-transparent via-white/45 to-transparent"
        style={{ transform: sheen }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(255_255_255/0.75)_0%,rgb(255_255_255/0)_16%,rgb(15_23_42/0.05)_46%,rgb(15_23_42/0.05)_56%,rgb(255_255_255/0)_84%,rgb(255_255_255/0.7)_100%)]" />

      <motion.div
        className="absolute left-0 w-px origin-left bg-red-500/18 transition-opacity duration-200"
        style={{
          height: unit * 0.72,
          opacity: drawing ? 1 : 0,
          top: ruler.pencilState?.edge === "in" ? height - unit * 0.72 : 0,
          transform: span,
        }}
      />

      <svg
        aria-hidden="true"
        width={width}
        height={height}
        className="absolute inset-0 stroke-slate-700"
      >
        <g transform={`translate(${String(width / 2 + body.zero * unit)} 0)`}>
          <Scale
            count={body.centimetres}
            divisions={10}
            size={unit}
            step={0.1}
            tick={metricTick}
            unit="CM"
          />
          <Scale
            bottom
            count={body.inches}
            divisions={16}
            size={unit}
            step={INCH / 16}
            tick={imperialTick}
            unit="INCH"
          />
        </g>
      </svg>

      <div
        className="absolute inset-0 flex flex-col items-center justify-center font-bold text-slate-500 opacity-70"
        style={{ fontSize: unit * 0.24 }}
      >
        <span className="tracking-[0.3em] uppercase">{engraving}</span>
        <span className="my-[0.45em] h-px w-[6em] bg-slate-400" />
        <span className="text-[0.8em] font-normal">{model}</span>
      </div>

      <div className="absolute inset-0 rounded-[4px] shadow-[inset_0_0_0_1px_rgb(148_163_184/0.55),inset_0_2px_0_rgb(255_255_255/0.95),inset_0_-2px_0_rgb(255_255_255/0.7),inset_2px_0_0_rgb(255_255_255/0.6),inset_-2px_0_0_rgb(255_255_255/0.5)]" />
    </div>
  );
};

/** What the ruler does to the light: a soft shadow with a bright line where its edge focuses it. */
export const RulerLight = ({
  body,
  caustics,
  light,
  ruler,
  unit,
}: {
  body: RulerBody;
  caustics: number;
  light: number;
  ruler: Ruler;
  unit: number;
}) => {
  const { angle, lift, x, y } = ruler;
  const radians = (light * Math.PI) / 180;
  const away = { x: -Math.cos(radians), y: Math.sin(radians) };

  const cast = (near: number, far: number) => () => {
    const reach = near + lift.get() * far;

    return `translate(${String(x.get() * unit + away.x * reach)}px, ${String(y.get() * unit + away.y * reach)}px) rotate(${String(angle.get())}deg)`;
  };

  const contact = useTransform(cast(3, 10));
  const soft = useTransform(cast(9, 26));
  const bright = useTransform(cast(6, 20));
  const contactFade = useTransform(lift, [0, 1], [0.34, 0.12]);
  const softFade = useTransform(lift, [0, 1], [0.24, 0.3]);

  const edge = (normal: number) => () => {
    const facing =
      Math.cos(((angle.get() + normal) * Math.PI) / 180) * away.x +
      Math.sin(((angle.get() + normal) * Math.PI) / 180) * away.y;

    return Math.max(0, facing) * caustics;
  };

  const right = useTransform(edge(0));
  const bottom = useTransform(edge(90));
  const left = useTransform(edge(180));
  const top = useTransform(edge(270));

  const box = {
    height: RULER_HEIGHT * unit,
    left: (-body.length * unit) / 2,
    top: (-RULER_HEIGHT * unit) / 2,
    width: body.length * unit,
  };

  return (
    <div aria-hidden="true" data-slot="drafting-ruler-light" className="pointer-events-none">
      <motion.div
        className="absolute rounded-[6px] bg-slate-900 blur-[14px]"
        style={{ ...box, opacity: softFade, transform: soft }}
      />
      <motion.div
        className="absolute rounded-[4px] bg-slate-900 blur-[3px]"
        style={{ ...box, opacity: contactFade, transform: contact }}
      />
      <motion.div className="absolute" style={{ ...box, transform: bright }}>
        <motion.div
          className="absolute inset-x-1 -bottom-1 h-2.5 rounded-full bg-linear-to-b from-sky-100 via-white to-amber-100 blur-[2px]"
          style={{ opacity: bottom }}
        />
        <motion.div
          className="absolute inset-x-1 -top-1 h-2.5 rounded-full bg-linear-to-t from-sky-100 via-white to-amber-100 blur-[2px]"
          style={{ opacity: top }}
        />
        <motion.div
          className="absolute inset-y-1 -right-1 w-2.5 rounded-full bg-linear-to-r from-sky-100 via-white to-amber-100 blur-[2px]"
          style={{ opacity: right }}
        />
        <motion.div
          className="absolute inset-y-1 -left-1 w-2.5 rounded-full bg-linear-to-l from-sky-100 via-white to-amber-100 blur-[2px]"
          style={{ opacity: left }}
        />
      </motion.div>
    </div>
  );
};
