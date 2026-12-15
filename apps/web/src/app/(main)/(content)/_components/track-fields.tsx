import { useEffect, useEffectEvent, useRef, useState } from "react";
import { PlayIcon, PauseIcon } from "lucide-react";
import { ButtonPrimitive } from "@repo/ui/components/button";
import { SliderPrimitive as Slider } from "@repo/ui/components/slider";
import { cn } from "cn";
import { PROP_ROW, ROW_LABEL } from "./control-row.ts";
import type { ControlEntry } from "./control-format.ts";
import { snapNumber } from "./control-format.ts";
import { ICON_BUTTON, NumericInput } from "./numeric-input.tsx";

type Field<T extends "progress" | "range"> = Extract<ControlEntry, { type: T }> & {
  onChange: (value: Extract<ControlEntry, { type: T }>["value"]) => void;
};

export const RangeField = ({ control, value: [low, high], label, onChange }: Field<"range">) => {
  const { min, max, step = 1 } = control;
  const span = max - min || 1;

  const band = useRef<{ startX: number; low: number; width: number; scale: number } | null>(null);

  const thumb =
    "h-full w-px bg-foreground/10 after:absolute after:bottom-0 after:h-2 after:w-px after:bg-foreground/70 outline-none has-focus-visible:ring-2 has-focus-visible:ring-ring";

  return (
    <div className="relative h-9">
      <div
        className={cn(
          PROP_ROW,
          "pointer-events-none absolute inset-0 z-10 gap-0 pr-1.5 [&_input]:pointer-events-auto",
        )}
      >
        <span className={cn(ROW_LABEL, "mr-auto")}>{label}</span>
        <NumericInput
          compact
          label={`${label} minimum`}
          min={min}
          max={high}
          step={step}
          value={low}
          onChange={(v) => {
            onChange([v, high]);
          }}
        />
        –
        <NumericInput
          compact
          label={`${label} maximum`}
          min={min}
          max={max}
          step={step}
          value={high}
          onChange={(v) => {
            onChange([low, Math.max(low, v)]);
          }}
        />
      </div>
      <Slider.Root
        min={min}
        max={max}
        step={step}
        thumbCollisionBehavior="none"
        value={[low, high]}
        onValueChange={(values) => {
          const [start, end] = values;

          if (start !== undefined && end !== undefined) {
            onChange([start, end]);
          }
        }}
        className="relative h-full cursor-ew-resize touch-none"
      >
        <Slider.Control className="flex h-full items-center">
          <Slider.Track className="h-full w-full">
            <Slider.Indicator className="h-full bg-foreground/10" />
          </Slider.Track>
          <Slider.Thumb index={0} aria-label={`${label} lower handle`} className={thumb} />
          <Slider.Thumb index={1} aria-label={`${label} upper handle`} className={thumb} />
        </Slider.Control>
        <div
          aria-hidden
          className="absolute inset-y-0 touch-none"
          style={{
            left: `calc(${((low - min) * 100) / span}% + 6px)`,
            width: `max(0px, calc(${((high - low) * 100) / span}% - 12px))`,
          }}
          onPointerDown={(e) => {
            const rect = e.currentTarget.parentElement?.getBoundingClientRect();

            if (e.button !== 0 || !rect || rect.width === 0) {
              return;
            }

            band.current = { startX: e.clientX, low, width: high - low, scale: span / rect.width };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const drag = band.current;

            if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) {
              return;
            }

            const position = drag.low + (e.clientX - drag.startX) * drag.scale;

            const left = Math.min(
              max - drag.width,
              snapNumber(position, { min, max, step, default: min, type: "number" }),
            );

            onChange([left, Number((left + drag.width).toFixed(10))]);
          }}
        />
      </Slider.Root>
    </div>
  );
};

export const ProgressField = ({ label, value, control, onChange }: Field<"progress">) => {
  const [playback, setPlayback] = useState<{ start: number; from: number } | null>(null);

  const tick = useEffectEvent((time: number) => {
    if (!playback) {
      return false;
    }

    const next = playback.from + Math.max(0, time - playback.start) / (1000 * control.duration);

    if (next >= 1 && control.loop !== true) {
      onChange(1);
      setPlayback(null);

      return false;
    }

    onChange(next % 1);

    return true;
  });

  useEffect(() => {
    let frame = 0;

    const advance = (time: number) => {
      if (tick(time)) {
        frame = requestAnimationFrame(advance);
      }
    };

    if (playback) {
      frame = requestAnimationFrame(advance);
    }

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [playback]);

  return (
    <div className={cn(PROP_ROW, "gap-0 px-0")}>
      <Slider.Root
        value={value}
        min={0}
        max={1}
        step={0.001}
        onValueChange={(next) => {
          setPlayback(null);
          onChange(next);
        }}
        className="relative h-full min-w-0 flex-1 has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-ring/50"
      >
        <Slider.Control className="relative flex h-full cursor-ew-resize touch-none items-center select-none">
          <Slider.Track className="h-full w-full">
            <Slider.Indicator className="h-full bg-foreground/10" />
          </Slider.Track>
          <span className="pointer-events-none absolute inset-x-2.5 truncate">{label}</span>
          <Slider.Thumb
            aria-label={label}
            aria-valuetext={`${Math.round(value * 100)}%`}
            className="size-px opacity-0"
          />
        </Slider.Control>
      </Slider.Root>
      <ButtonPrimitive
        className={cn(
          ICON_BUTTON,
          "h-full w-8 rounded-none border-l border-foreground/5 [&>svg]:size-3 [&>svg]:fill-current",
        )}
        type="button"
        aria-label={(playback ? "Pause " : "Play ") + label}
        onClick={() => {
          setPlayback(
            playback ? null : { from: value === 1 ? 0 : value, start: performance.now() },
          );
        }}
      >
        {playback ? <PauseIcon /> : <PlayIcon />}
      </ButtonPrimitive>
    </div>
  );
};

export const MonitorField = ({ label, value }: Extract<ControlEntry, { type: "monitor" }>) => {
  const [samples, setSamples] = useState<number[]>([]);

  const sample = useEffectEvent(() => {
    setSamples((history) => [...history.slice(-59), value]);
  });

  useEffect(() => {
    const id = setInterval(sample, 100);

    return () => {
      clearInterval(id);
    };
  }, []);
  const min = Math.min(...samples, value);
  const span = Math.max(...samples, value) - min;

  const line = samples
    .map((n, i) => [60 - samples.length + i, span ? 32 - (28 * (n - min)) / span : 18].join(","))
    .join(" ");

  return (
    <div className="relative">
      <div className={PROP_ROW}>
        <span className={ROW_LABEL}>{label}</span>
        <span className="text-xs">{Number(value.toFixed(3))}</span>
      </div>
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full text-foreground/50"
        viewBox="0 0 59 36"
        preserveAspectRatio="none"
      >
        <polygon
          fill="currentColor"
          opacity=".14"
          points={`60,36 ${60 - samples.length},36 ${line}`}
        />
        <polyline
          fill="none"
          stroke="currentColor"
          vectorEffect="non-scaling-stroke"
          points={line}
        />
      </svg>
    </div>
  );
};
