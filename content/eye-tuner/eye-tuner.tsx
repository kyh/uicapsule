"use client";

import { useRef } from "react";
import type { ComponentProps, CSSProperties, PointerEvent } from "react";
import { Slider } from "@base-ui/react/slider";
import { cn } from "cn";

import { TunerArch } from "./tuner-arch";
import type { TunerStation } from "./tuner-dial";
import { CENTRE, frequencyFor } from "./tuner-dial";
import { TunerEye } from "./tuner-eye";
import { TunerStatic } from "./tuner-static";
import { TunerGuides, TunerType } from "./tuner-type";
import { useTuner } from "./use-tuner";

export type { TunerStation } from "./tuner-dial";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Cutive+Mono&family=Zen+Maru+Gothic:wght@500;700&display=swap";

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const SWEEP = "M50 250A150 150 0 0 1 350 250";

export const DEFAULT_STATIONS: readonly TunerStation[] = [
  { frequency: 82.6, gloss: "weather", reading: "tenki", word: "てんき" },
  { frequency: 88.4, gloss: "nuts", reading: "kinomi", word: "きのみ" },
  { frequency: 94, gloss: "radio", reading: "rajio", word: "ラジオ" },
  { frequency: 99.7, gloss: "music", reading: "ongaku", word: "おんがく" },
  { frequency: 105.2, gloss: "good night", reading: "oyasumi", word: "おやすみ" },
];

const spoken = (value: number, tuned: TunerStation | null) =>
  `${value.toFixed(1)} megahertz, ${tuned ? `${tuned.word}, ${tuned.gloss}` : "static"}`;

export interface EyeTunerProps {
  /** Scans from station to station until someone takes the dial. */
  autoPlay?: boolean;
  blink?: boolean;
  blue?: string;
  /** Distance in MHz at which a station starts to come through. */
  capture?: number;
  defaultValue?: number;
  /** Distance in MHz at which a dragged needle drops onto a station. */
  detent?: number;
  /** How far the eye opens when a station is in. */
  dilation?: number;
  /** How fast the loose kana drift. */
  drift?: number;
  /** Seconds the scan rests on each station. */
  dwell?: number;
  /** Loose kana on the page; the first four spell the words. */
  glyphs?: number;
  grain?: number;
  /** Printed under the eye while no station is in. */
  idleLabel?: string;
  max?: number;
  min?: number;
  onTune?: (station: TunerStation | null) => void;
  onValueChange?: (frequency: number) => void;
  paper?: string;
  red?: string;
  stations?: readonly TunerStation[];
  unitLabel?: string;
  /** Height of the sound drawn inside the arch; 0 leaves it empty. */
  wave?: number;
  weight?: number;
}

export const EyeTuner = ({
  autoPlay,
  blink,
  blue = "#007ac2",
  capture = 2.4,
  defaultValue,
  detent,
  dilation,
  drift,
  dwell,
  glyphs,
  grain = 0.5,
  idleLabel = "FREQ. MODULATION",
  max = 108,
  min = 80,
  onTune,
  onValueChange,
  paper = "#e4e2d6",
  red = "#cf4e26",
  stations = DEFAULT_STATIONS,
  unitLabel = "MHz // INPUT",
  wave,
  weight = 1.5,
  className,
  style,
  ...props
}: EyeTunerProps & Omit<ComponentProps<"div">, keyof EyeTunerProps>) => {
  const posterRef = useRef<SVGSVGElement>(null);

  const tuner = useTuner({
    autoPlay,
    capture,
    defaultValue,
    detent,
    dwell,
    max,
    min,
    onTune,
    onValueChange,
    stations,
  });

  const { dragging, tuned } = tuner;

  const turnTo = (event: PointerEvent) => {
    const box = posterRef.current?.getBoundingClientRect();

    if (box) {
      const unit = box.width / 400;
      const x = event.clientX - box.left - CENTRE.x * unit;
      const y = event.clientY - box.top - CENTRE.y * unit;

      tuner.turnTo(frequencyFor((Math.atan2(y, x) * 180) / Math.PI, min, max));
    }
  };

  const theme: CSSProperties & Record<`--${string}`, string> = {
    ...style,
    "--tuner-blue": blue,
    "--tuner-paper": paper,
    "--tuner-red": red,
    backgroundColor: paper,
  };

  return (
    <div
      data-slot="eye-tuner"
      data-tuned={tuned ? "" : undefined}
      className={cn(
        "group/tuner relative flex size-full min-h-80 items-center justify-center overflow-hidden select-none [container-type:size]",
        className,
      )}
      {...props}
      style={theme}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />

      <Slider.Root
        min={min}
        max={max}
        step={0.1}
        largeStep={1}
        value={tuner.value}
        onValueChange={(next) => {
          tuner.tune(next);
        }}
        className="relative aspect-4/5 w-[min(100cqw,74cqh)]"
      >
        <Slider.Track className="size-full">
          <svg
            ref={posterRef}
            aria-hidden="true"
            viewBox="0 0 400 500"
            className="pointer-events-none absolute inset-0 size-full touch-none overflow-visible fill-none stroke-(--tuner-blue) [stroke-linecap:round] [stroke-linejoin:round]"
            strokeWidth={weight}
          >
            <TunerGuides tuner={tuner} />
            <TunerArch max={max} min={min} stations={stations} tuner={tuner} wave={wave} />
            <TunerEye blink={blink} dilation={dilation} max={max} min={min} tuner={tuner} />

            <TunerStatic
              capture={capture}
              count={glyphs}
              drift={drift}
              stations={stations}
              tuner={tuner}
            />

            <TunerType idleLabel={idleLabel} tuner={tuner} unitLabel={unitLabel} />

            <path
              data-slot="eye-tuner-grip"
              d={SWEEP}
              strokeWidth="78"
              className={cn(
                "[pointer-events:stroke] touch-none stroke-transparent [stroke-linecap:butt]",
                dragging ? "cursor-grabbing" : "cursor-grab",
              )}
              onPointerDown={(event) => {
                if (event.isPrimary && event.button === 0) {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  tuner.drag(true);
                  turnTo(event);
                }
              }}
              onPointerMove={(event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                  turnTo(event);
                }
              }}
              onLostPointerCapture={() => {
                tuner.drag(false);
              }}
            />
          </svg>
          <Slider.Thumb
            aria-label="Frequency"
            aria-valuetext={spoken(tuner.value, tuned)}
            onFocus={(event) => {
              if (event.currentTarget.matches(":focus-visible")) {
                tuner.wake();
                tuner.hold(true);
              }
            }}
            onBlur={() => {
              tuner.hold(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "PageUp" || event.key === "PageDown") {
                event.preventDefault();
                tuner.seek(event.key === "PageUp" ? 1 : -1);
              }
            }}
          />
        </Slider.Track>
      </Slider.Root>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-size-[260px_260px] mix-blend-multiply"
        style={{ backgroundImage: GRAIN, opacity: grain * 0.24 }}
      />
    </div>
  );
};
