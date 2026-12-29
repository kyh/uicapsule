"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { WIREFRAME_HEIGHT, WIREFRAME_WIDTH } from "./wireframe";
import type { Wireframe, WireframeBlock } from "./wireframe";

export interface WireframeBuild {
  from: Wireframe | null;
  to: Wireframe;
}

export interface WireframeTimeline {
  build: WireframeBuild | null;
  /** Position on the version timeline, fractions sit between two versions. */
  head: MotionValue<number>;
  /** Progress of the running build, from 0 to 1. */
  progress: MotionValue<number>;
  versions: Wireframe[];
}

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

const settle = (amount: number) => 1 - (1 - amount) ** 3 * Math.cos(amount * 4.2);

const PALETTE = [
  "[--wf-tone:0%]",
  "[--wf-bright:color-mix(in_oklab,#27272a_var(--wf-tone),#a1a1aa)]",
  "[--wf-fill:color-mix(in_oklab,#e4e4e7_var(--wf-tone),#18181b)]",
  "[--wf-ink:color-mix(in_oklab,#a1a1aa_var(--wf-tone),#45454d)]",
  "[--wf-line:color-mix(in_oklab,#a1a1aa_var(--wf-tone),#3f3f46)]",
  "[--wf-paper:color-mix(in_oklab,#f4f4f5_var(--wf-tone),#0b0b0d)]",
];

const LINES = [0.76, 0.5, 0.66, 0.84, 0.42, 0.7, 0.58, 0.8];
const BARS = [0.42, 0.66, 0.5, 0.86, 0.6, 0.98, 0.74, 0.56, 0.9];
const TREND = [0.02, 0.24, 0.14, 0.58, 0.4, 0.8, 0.5, 0.92, 0.7, 1, 0.82];

type Look = Pick<Wireframe, "radius" | "stroke" | "tone"> & { shadow: number };

const lookOf = ({ hardShadow, radius, stroke, tone }: Wireframe) =>
  ({ radius, shadow: hardShadow ? 1 : 0, stroke, tone }) satisfies Look;

const PLAIN: Look = { radius: 7, shadow: 0, stroke: 1, tone: 0 };

const mixLook = (from: Look, to: Look, amount: number) =>
  ({
    radius: mix(from.radius, to.radius, amount),
    shadow: mix(from.shadow, to.shadow, amount),
    stroke: mix(from.stroke, to.stroke, amount),
    tone: mix(from.tone, to.tone, amount),
  }) satisfies Look;

const lookAt = (versions: Wireframe[], position: number) => {
  const low = versions[Math.floor(position)];
  const high = versions[Math.ceil(position)] ?? low;

  return low && high ? mixLook(lookOf(low), lookOf(high), position % 1) : PLAIN;
};

export const useWireframeLook = ({ build, head, progress, versions }: WireframeTimeline) =>
  useTransform(() => {
    const position = Math.min(Math.max(head.get(), 0), Math.max(versions.length - 1, 0));
    const built = clamp(progress.get() * 1.6);

    if (!build) {
      return lookAt(versions, position);
    }

    return mixLook(build.from ? lookOf(build.from) : PLAIN, lookOf(build.to), built);
  });

interface Sample {
  h: number;
  opacity: number;
  ready: number;
  w: number;
  x: number;
  y: number;
}

const shrunk = ({ h, w, x, y }: WireframeBlock) => ({
  h: h * 0.7,
  w: w * 0.7,
  x: x + w * 0.15,
  y: y + h * 0.15,
});

const between = (
  from: WireframeBlock | undefined,
  to: WireframeBlock | undefined,
  amount: number,
) => {
  const start = from ?? (to && shrunk(to));
  const end = to ?? (from && shrunk(from));

  if (!start || !end) {
    return { h: 0, opacity: 0, w: 0, x: 0, y: 0 };
  }

  return {
    h: Math.max(mix(start.h, end.h, amount), 0),
    opacity: clamp(mix(from ? 1 : 0, to ? 1 : 0, amount)),
    w: Math.max(mix(start.w, end.w, amount), 0),
    x: mix(start.x, end.x, amount),
    y: mix(start.y, end.y, amount),
  };
};

const find = (wireframe: Wireframe | null | undefined, id: string) =>
  wireframe?.blocks.find((item) => item.id === id);

const Lines = ({ block, from = 0 }: { block: WireframeBlock; from?: number }) => {
  const pad = Math.min(10, block.h * 0.24);
  const count = Math.max(1, Math.floor((block.h - pad * 2 - from + 8) / 13));

  return Array.from({ length: Math.min(count, 9) }, (_, index) => (
    <rect
      key={index}
      x={pad}
      y={pad + from + index * 13}
      width={Math.max(block.w - pad * 2, 0) * (LINES[index % LINES.length] ?? 0.6)}
      height={5}
      fill="var(--wf-ink)"
    />
  ));
};

const Bars = ({ block }: { block: WireframeBlock }) => {
  const count = Math.max(3, Math.min(BARS.length, Math.floor((block.w - 12) / 14)));
  const slot = (block.w - 20) / count;
  const room = block.h - 20;

  return BARS.slice(0, count).map((value, index) => (
    <rect
      key={value}
      x={10 + index * slot + slot * 0.15}
      y={10 + room * (1 - value)}
      width={slot * 0.7}
      height={room * value}
      fill="var(--wf-ink)"
    />
  ));
};

const trendPath = ({ h, w }: WireframeBlock) =>
  TREND.map((value, index) => {
    const x = 10 + ((w - 20) * index) / (TREND.length - 1);
    const y = h - 12 - (h - 24) * value;

    return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");

const Chart = ({ block, draw }: { block: WireframeBlock; draw: MotionValue<number> }) => (
  <>
    {[0.25, 0.5, 0.75].map((line) => (
      <path
        key={line}
        d={`M10 ${block.h * line}H${block.w - 10}`}
        stroke="var(--wf-line)"
        strokeDasharray="2 4"
        opacity={0.7}
      />
    ))}
    <motion.path
      d={trendPath(block)}
      fill="none"
      stroke="var(--wf-bright)"
      strokeWidth={2}
      strokeLinejoin="round"
      style={{ pathLength: draw }}
    />
  </>
);

const Picture = ({ block: { h, w } }: { block: WireframeBlock }) => (
  <>
    <circle
      cx={w * 0.74}
      cy={h * 0.3}
      r={Math.min(w, h) * 0.1}
      fill="none"
      stroke="var(--wf-ink)"
      strokeWidth={1.5}
    />
    <path
      d={`M1 ${h * 0.78}L${w * 0.32} ${h * 0.36}L${w * 0.56} ${h * 0.7}L${w * 0.7} ${h * 0.54}L${w - 1} ${h * 0.84}V${h - 1}H1Z`}
      fill="var(--wf-ink)"
      opacity={0.45}
    />
  </>
);

const Headline = ({ block }: { block: WireframeBlock }) => {
  const size = Math.min(block.h * 0.22, 16);

  return (
    <>
      <rect x={10} y={10} width={block.w * 0.72} height={size} fill="var(--wf-bright)" />
      {block.h > 60 && (
        <rect x={10} y={16 + size} width={block.w * 0.46} height={size} fill="var(--wf-bright)" />
      )}
      <Lines block={block} from={block.h > 60 ? size * 2 + 14 : size + 6} />
    </>
  );
};

const Bar = ({ block: { h, w } }: { block: WireframeBlock }) => (
  <>
    <rect x={8} y={h / 2 - 4} width={8} height={8} fill="var(--wf-bright)" />
    <rect x={24} y={h / 2 - 2.5} width={w * 0.3} height={5} fill="var(--wf-ink)" />
    <rect x={w - 58} y={h / 2 - 2.5} width={20} height={5} fill="var(--wf-ink)" />
    <rect x={w - 30} y={h / 2 - 2.5} width={20} height={5} fill="var(--wf-ink)" />
  </>
);

const Action = ({ block: { h, w } }: { block: WireframeBlock }) => (
  <>
    <rect width={w} height={h} fill="var(--wf-bright)" />
    <rect x={w * 0.22} y={h / 2 - 2.5} width={w * 0.56} height={5} fill="var(--wf-paper)" />
  </>
);

const BlockContent = ({ block, draw }: { block: WireframeBlock; draw: MotionValue<number> }) => {
  switch (block.kind) {
    case "bar": {
      return <Bar block={block} />;
    }

    case "bars": {
      return <Bars block={block} />;
    }

    case "button": {
      return <Action block={block} />;
    }

    case "chart": {
      return <Chart block={block} draw={draw} />;
    }

    case "headline": {
      return <Headline block={block} />;
    }

    case "image": {
      return <Picture block={block} />;
    }

    case "nav":
    case "text": {
      return <Lines block={block} />;
    }

    case "tile": {
      return null;
    }

    default: {
      return null;
    }
  }
};

interface Layer {
  block: WireframeBlock;
  first: number;
  key: string;
  last: number;
  role: "from" | "still" | "to";
}

const sameContent = (left: WireframeBlock, right: WireframeBlock) =>
  left.kind === right.kind && left.w === right.w && left.h === right.h;

const layersOf = (id: string, versions: Wireframe[], build: WireframeBuild | null) => {
  if (build) {
    const from = find(build.from, id);
    const to = find(build.to, id);

    return [
      ...(from ? [{ block: from, first: 0, key: "from", last: 0, role: "from" as const }] : []),
      ...(to ? [{ block: to, first: 0, key: "to", last: 0, role: "to" as const }] : []),
    ];
  }

  const layers: Layer[] = [];

  for (const [index, wireframe] of versions.entries()) {
    const current = find(wireframe, id);
    const previous = layers.at(-1);

    if (current && previous?.last === index - 1 && sameContent(previous.block, current)) {
      previous.last = index;
    } else if (current) {
      layers.push({ block: current, first: index, key: `${index}`, last: index, role: "still" });
    }
  }

  return layers;
};

const weightOf = ({ first, last, role }: Layer, head: number, ready: number) => {
  if (role === "from") {
    return clamp(1 - ready * 3);
  }

  if (role === "to") {
    return clamp(ready * 2 - 1);
  }

  return clamp(1 - Math.max(first - head, head - last, 0) * 1.4);
};

interface BlockLayerProps {
  head: MotionValue<number>;
  layer: Layer;
  look: MotionValue<Look>;
  sample: MotionValue<Sample>;
}

const BlockLayer = ({ head, layer, look, sample }: BlockLayerProps) => {
  const { block, role } = layer;
  const weight = useTransform(() => weightOf(layer, head.get(), sample.get().ready));
  const display = useTransform(weight, (value) => (value > 0.01 ? "inline" : "none"));
  const scaleX = useTransform(sample, ({ w }) => w / block.w);
  const scaleY = useTransform(sample, ({ h }) => h / block.h);

  const clipPath = useTransform(
    look,
    ({ radius, stroke }) =>
      `inset(${stroke / 2}px round ${Math.max(radius - stroke / 2, 0)}px) fill-box`,
  );

  const draw = useTransform(sample, ({ ready }) => (role === "to" ? clamp(ready * 2 - 1) : 1));

  return (
    <motion.g
      style={{ clipPath, display, opacity: weight, originX: 0, originY: 0, scaleX, scaleY }}
    >
      <rect width={block.w} height={block.h} fill="none" />
      <BlockContent block={block} draw={draw} />
    </motion.g>
  );
};

interface BlockSlotProps extends WireframeTimeline {
  accent: string;
  count: number;
  id: string;
  look: MotionValue<Look>;
  order: number;
  reduced: boolean;
}

const BlockSlot = ({
  accent,
  build,
  count,
  head,
  id,
  look,
  order,
  progress,
  reduced,
  versions,
}: BlockSlotProps) => {
  const layers = useMemo(() => layersOf(id, versions, build), [build, id, versions]);

  const sample = useTransform(() => {
    if (build) {
      const from = find(build.from, id);
      const to = find(build.to, id);
      const ready = clamp((progress.get() * (count + 1.4) - order) / 2.4);
      const stepped = ready < 0.5 ? 0 : 1;
      const travel = reduced ? stepped : settle(ready);
      const placed = between(from ?? to, to, travel);

      return { ...placed, ready: to ? ready : 1 - ready } satisfies Sample;
    }

    const position = Math.min(Math.max(head.get(), 0), versions.length - 1);
    const low = Math.floor(position);

    const placed = between(
      find(versions[low], id),
      find(versions[Math.ceil(position)], id),
      position - low,
    );

    return { ...placed, ready: 1 } satisfies Sample;
  });

  const x = useTransform(sample, (value) => value.x);
  const y = useTransform(sample, (value) => value.y);
  const width = useTransform(sample, (value) => value.w);
  const height = useTransform(sample, (value) => value.h);
  const opacity = useTransform(sample, (value) => value.opacity);
  const solid = useTransform(sample, (value) => value.ready);
  const skeleton = useTransform(sample, (value) => 1 - value.ready);

  const flash = useTransform(sample, (value) =>
    build && value.ready > 0 ? Math.sin(value.ready * Math.PI) : 0,
  );

  const radius = useTransform(look, (value) => value.radius);
  const stroke = useTransform(look, (value) => value.stroke);

  const dash = useTransform(() => {
    const shown = build ? build.to : versions[Math.round(head.get())];

    return find(shown, id)?.kind === "tile" ? "4 3" : "none";
  });

  return (
    <motion.g data-slot="wireframe-block" style={{ opacity, x, y }}>
      <motion.rect
        width={width}
        height={height}
        rx={radius}
        fill="var(--wf-fill)"
        stroke="var(--wf-line)"
        strokeWidth={stroke}
        style={{ opacity: solid, strokeDasharray: dash }}
      />
      {layers.map((layer) => (
        <BlockLayer key={layer.key} head={head} layer={layer} look={look} sample={sample} />
      ))}
      {build && (
        <>
          <motion.g style={{ opacity: skeleton }}>
            <motion.rect
              width={width}
              height={height}
              rx={radius}
              fill="var(--wf-fill)"
              stroke="var(--wf-line)"
              strokeDasharray="4 3"
              className="motion-safe:animate-pulse"
              style={{ animationDelay: `${order * 110}ms` }}
            />
          </motion.g>
          <motion.rect
            width={width}
            height={height}
            rx={radius}
            fill="none"
            stroke={accent}
            strokeWidth={1.5}
            style={{ opacity: flash }}
          />
        </>
      )}
    </motion.g>
  );
};

export interface WireframeViewProps extends WireframeTimeline {
  accent: string;
  label: string;
  look: MotionValue<Look>;
  reduced: boolean;
}

export const WireframeView = ({
  accent,
  build,
  head,
  label,
  look,
  progress,
  reduced,
  versions,
}: WireframeViewProps) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useLayoutEffect(() => {
    const paint = ({ tone }: Look) => {
      svgRef.current?.style.setProperty("--wf-tone", `${(tone * 100).toFixed(1)}%`);
    };

    paint(look.get());

    return look.on("change", paint);
  }, [look]);

  const slots = useMemo(() => {
    const sources = build ? [build.to, ...(build.from ? [build.from] : [])] : versions.toReversed();

    const ids = new Set(sources.flatMap(({ blocks }) => blocks.map(({ id }) => id)));

    if (!build) {
      return [...ids].map((id) => ({ id, order: 0 }));
    }

    return [...ids]
      .map((id) => ({ id, order: build.to.blocks.findIndex((item) => item.id === id) }))
      .toSorted((left, right) => left.order - right.order);
  }, [build, versions]);

  const count = build?.to.blocks.length ?? 1;

  return (
    <svg
      ref={svgRef}
      data-slot="wireframe-view"
      aria-label={label}
      viewBox={`0 0 ${WIREFRAME_WIDTH} ${WIREFRAME_HEIGHT}`}
      className={cn("block h-auto w-full bg-(--wf-paper)", PALETTE)}
    >
      <title>{label}</title>
      {slots.map(({ id, order }) => (
        <BlockSlot
          key={id}
          accent={accent}
          build={build}
          count={count}
          head={head}
          id={id}
          look={look}
          order={Math.max(order, 0)}
          progress={progress}
          reduced={reduced}
          versions={versions}
        />
      ))}
    </svg>
  );
};
