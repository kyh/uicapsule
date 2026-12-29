import { useState } from "react";
import type { PointerEvent } from "react";
import { Slider } from "@base-ui/react/slider";
import { motion, useTransform } from "motion/react";
import { cn } from "cn";

import { grabPointer, holdsPointer, RING } from "./pointer-grab";
import type { SheetPoint } from "./ruler-geometry";
import type { Ruler } from "./use-ruler";

/** The hanging hole: take hold of it to swing the ruler about its middle. */
export const RulerPivot = ({
  locate,
  ruler,
}: {
  locate: (event: PointerEvent) => SheetPoint;
  ruler: Ruler;
}) => {
  const [reading, setReading] = useState(0);
  const { angle, hold, swing } = ruler;
  const text = useTransform(() => `${Math.abs(angle.get()).toFixed(1)}°`);

  return (
    <div
      data-slot="drafting-ruler-pivot"
      className={cn(
        "group/pivot absolute top-1/2 left-[calc(var(--cm)*0.85)] size-11 -translate-1/2 cursor-grab touch-none rounded-full active:cursor-grabbing",
        RING,
      )}
      onPointerDown={(event) => {
        if (grabPointer(event)) {
          hold(true);
          swing.start(locate(event));
        }
      }}
      onPointerMove={(event) => {
        if (holdsPointer(event)) {
          swing.move(locate(event));
        }
      }}
      onLostPointerCapture={() => {
        hold(false);
        swing.end();
        setReading(Math.round(angle.get()));
      }}
    >
      <div className="absolute top-1/2 left-1/2 size-[calc(var(--cm)*0.56)] -translate-1/2 rounded-full border border-slate-500 bg-slate-700 shadow-[inset_0_2px_4px_rgb(0_0_0/0.8),0_1px_0_rgb(255_255_255/0.6),0_0_0_0_rgb(51_65_85/0)] transition-shadow duration-200 group-hover/pivot:shadow-[inset_0_2px_4px_rgb(0_0_0/0.8),0_1px_0_rgb(255_255_255/0.6),0_0_0_5px_rgb(51_65_85/0.16)]" />
      <Slider.Root
        min={-90}
        max={90}
        step={1}
        largeStep={15}
        value={reading}
        onValueChange={(next) => {
          setReading(next);
          swing.to(next);
        }}
        className="pointer-events-none absolute inset-0"
      >
        <Slider.Track className="absolute inset-0">
          <Slider.Thumb
            aria-label="Ruler angle"
            aria-valuetext={`${String(reading)} degrees`}
            onFocus={() => {
              setReading(Math.round(angle.get()));
            }}
          />
        </Slider.Track>
      </Slider.Root>
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 ml-6 -translate-y-1/2 rounded-[5px] bg-slate-800 px-2 py-1.5 text-[13px] leading-none font-medium text-white tabular-nums opacity-0 transition-opacity duration-150 group-data-[grip=swing]/ruler:opacity-100"
      >
        {text}
      </motion.span>
    </div>
  );
};
