import { SegmentedControl } from "@repo/ui/components/segmented-control";
import { useId, useRef } from "react";
import type { PointerEvent } from "react";
import { spring } from "motion";
import { ButtonPrimitive } from "@repo/ui/components/button";
import { cn } from "cn";

import type { ControlEntry } from "./control-format.ts";
import { PROP_ROW, ROW_LABEL } from "./control-row.ts";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@repo/ui/components/collapsible";
import { ChevronDownIcon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@repo/ui/components/select";
import { ScrubSlider } from "./scrub-slider.tsx";

type MotionValue = Extract<ControlEntry, { type: "spring" }>["value"];

type Spring = Exclude<MotionValue, { duration: number }>;

type Easing = Exclude<MotionValue, Spring>;

interface MotionProps {
  value: MotionValue;
  label: string;
  onChange: (next: MotionValue) => void;
}

const modes = [
  { value: "ease", label: "Easing" },
  { value: "simple", label: "Time" },
  { value: "physics", label: "Physics" },
];

const SpringPlot = ({ value }: { value: Spring }) => {
  const curve = spring({ ...value, keyframes: [0, 1] });

  const span =
    "visualDuration" in value
      ? value.visualDuration * 1600
      : Math.min(10_000, Math.max(1300, (10_000 * value.mass) / value.damping));

  const points = Array.from({ length: 161 }, (_, i) => curve.next((i * span) / 160).value);
  const max = Math.max(1.1, ...points);
  const y = (n: number) => 76 - (70 * n) / max;

  return (
    <svg
      className="h-[72px] w-full overflow-visible px-2 pt-1 pb-3"
      viewBox="0 0 160 80"
      preserveAspectRatio="none"
      aria-hidden
    >
      <line
        x1="0"
        x2="160"
        y1={y(1)}
        y2={y(1)}
        stroke="currentColor"
        opacity=".22"
        strokeDasharray="3 3"
      />
      {Array.from({ length: 41 }, (_, i) => (
        <line
          key={i}
          x1={i * 4}
          x2={i * 4}
          y1={i % 10 === 0 ? 81 : 85}
          y2={89}
          stroke="currentColor"
          opacity=".35"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <polyline
        points={points.map((n, i) => `${i},${y(n)}`).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};

const slider = (
  name: string,
  n: number,
  min: number,
  max: number,
  step: number,
  change: (v: number) => void,
) => (
  <ScrubSlider
    label={name}
    value={n}
    control={{ type: "number", default: n, min, max, step }}
    onChange={change}
  />
);

const presets = [
  { name: "Linear", ease: [0, 0, 1, 1] },
  { name: "Ease", ease: [0.25, 0.1, 0.25, 1] },
  { name: "Ease In", ease: [0.42, 0, 1, 1] },
  { name: "Ease Out", ease: [0, 0, 0.58, 1] },
  { name: "Ease In Out", ease: [0.42, 0, 0.58, 1] },
] as const;

const modeOf = (value: MotionValue) => {
  if ("ease" in value) {
    return "ease";
  }

  return "visualDuration" in value ? "simple" : "physics";
};

export const MotionField = ({ label, value, onChange }: MotionProps) => {
  const id = useId();

  const cache = useRef<Record<string, MotionValue>>({
    ease: { duration: 0.3, ease: [0.25, 0.1, 0.25, 1] },
    simple: { visualDuration: 0.5, bounce: 0.2 },
    physics: { stiffness: 300, damping: 26, mass: 1 },
  });

  const current = modeOf(value);

  return (
    <Collapsible defaultOpen className="bg-background pt-1">
      <CollapsibleTrigger className="group flex h-9 w-full cursor-pointer items-center justify-between px-0.5 text-[13px] font-semibold text-foreground/70 hover:text-foreground">
        <span className="cap-center">{label}</span>
        <ChevronDownIcon className="size-3.5 -rotate-90 transition-transform group-data-panel-open:rotate-0" />
      </CollapsibleTrigger>
      <CollapsibleContent className="divide-y divide-foreground/5 overflow-hidden rounded-lg bg-muted">
        {"ease" in value ? (
          <EasePlot label={label} value={value} onChange={onChange} />
        ) : (
          <SpringPlot value={value} />
        )}
        <div className={cn(PROP_ROW, "gap-0 [&_[role=radio]]:px-1")}>
          <span id={id} className={ROW_LABEL}>
            Type
          </span>
          <SegmentedControl
            className="-mr-1.5"
            labelId={id}
            options={modes}
            value={current}
            onChange={(next) => {
              cache.current[current] = value;
              onChange(cache.current[next] ?? value);
            }}
          />
        </div>
        {"ease" in value ? (
          <>
            <Select
              value={value.ease.join(",")}
              onValueChange={(key) => {
                const preset = presets.find((p) => p.ease.join(",") === key);

                if (preset) {
                  onChange({ ...value, ease: preset.ease });
                }
              }}
            >
              <SelectTrigger
                aria-label={`${label} ease`}
                className={cn(
                  PROP_ROW,
                  "w-full rounded-none border-0 not-last:border-b border-foreground/6 bg-transparent shadow-none dark:bg-transparent [&>svg]:hidden",
                )}
              >
                <span>Ease</span>
                <span className="truncate text-xs tabular-nums">{value.ease.join(", ")}</span>
              </SelectTrigger>
              <SelectContent>
                {presets.map((p) => (
                  <SelectItem key={p.name} value={p.ease.join(",")}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {slider("Duration", value.duration, 0.01, 10, 0.01, (n) => {
              onChange({ ...value, duration: n });
            })}
          </>
        ) : (
          <SpringSliders value={value} onChange={onChange} />
        )}
      </CollapsibleContent>
    </Collapsible>
  );
};

const limit = (v: number, min: number, max: number) =>
  Number(Math.min(max, Math.max(min, v)).toFixed(2));

const EasePlot = ({ label, value, onChange }: MotionProps & { value: Easing }) => {
  const { ease, duration } = value;
  const [x1, y1, x2, y2] = ease;

  const min = Math.min(-0.24, y1 - 0.08, y2 - 0.08);
  const max = Math.max(1.24, y1 + 0.08, y2 + 0.08);
  const top = (y: number) => (100 * (max - y)) / (max - min);
  const dragStart = useRef({ x: 0, y: 0, span: 0 });

  const move = (first: boolean, x: number, y: number) => {
    const a = limit(x, 0, 1);
    const b = limit(y, -1, 2);
    onChange({ duration, ease: first ? [a, b, x2, y2] : [x1, y1, a, b] });
  };

  const handle = (first: boolean, x: number, y: number) => {
    const drag = (event: PointerEvent<HTMLButtonElement>) => {
      const rect = event.currentTarget.parentElement?.getBoundingClientRect();

      if (rect && event.currentTarget.hasPointerCapture(event.pointerId)) {
        move(
          first,
          (event.clientX - rect.left) / rect.width + dragStart.current.x,
          dragStart.current.y - (dragStart.current.span * (event.clientY - rect.top)) / rect.height,
        );
      }
    };

    return (
      <ButtonPrimitive
        type="button"
        aria-label={`${label} handle ${first ? 1 : 2}`}
        className="absolute size-4 -translate-1/2 cursor-grab touch-none rounded-full border-[3px] border-transparent bg-foreground bg-clip-padding hover:scale-110 active:cursor-grabbing"
        style={{ left: `${x * 100}%`, top: `${top(y)}%` }}
        onPointerDown={(event) => {
          const rect = event.currentTarget.parentElement?.getBoundingClientRect();

          if (rect) {
            dragStart.current = {
              x: x - (event.clientX - rect.left) / rect.width,
              y: y + ((max - min) * (event.clientY - rect.top)) / rect.height,
              span: max - min,
            };
          }

          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={drag}
        onKeyDown={(event) => {
          if (event.key.startsWith("Arrow")) {
            event.preventDefault();
            const step = event.shiftKey ? 0.1 : 0.01;
            move(
              first,
              x + step * (Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft")),
              y + step * (Number(event.key === "ArrowUp") - Number(event.key === "ArrowDown")),
            );
          }
        }}
      />
    );
  };

  return (
    <div className="h-[148px] px-6 bg-[radial-gradient(currentColor_0.7px,transparent_0.8px)] bg-size-[14px_14px] text-foreground/15">
      <div className="relative h-full text-foreground">
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
        >
          <path
            d={`M0 ${top(0)} L${100 * x1} ${top(y1)} M100 ${top(1)} L${100 * x2} ${top(y2)}`}
            fill="none"
            stroke="currentColor"
            opacity=".5"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={`M0 ${top(0)} C${100 * x1} ${top(y1)} ${100 * x2} ${top(y2)} 100 ${top(1)}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {handle(true, x1, y1)}
        {handle(false, x2, y2)}
      </div>
    </div>
  );
};

const SpringSliders = ({ value, onChange }: { value: Spring; onChange: MotionProps["onChange"] }) =>
  "visualDuration" in value ? (
    <>
      {slider("Duration", value.visualDuration, 0.01, 10, 0.01, (n) => {
        onChange({ ...value, visualDuration: n });
      })}
      {slider("Bounce", value.bounce, 0, 0.95, 0.01, (n) => {
        onChange({ ...value, bounce: n });
      })}
    </>
  ) : (
    <>
      {slider("Stiffness", value.stiffness, 1, 2000, 1, (n) => {
        onChange({ ...value, stiffness: n });
      })}
      {slider("Damping", value.damping, 1, 150, 1, (n) => {
        onChange({ ...value, damping: n });
      })}
      {slider("Mass", value.mass, 0.1, 10, 0.1, (n) => {
        onChange({ ...value, mass: n });
      })}
    </>
  );
