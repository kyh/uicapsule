"use client";

import type { ComponentProps } from "react";
import { Slider } from "@base-ui/react/slider";
import { AnimatePresence, motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

interface VersionTagProps {
  label: string;
}

/** Monospace tag whose digits roll when the version changes. */
export const VersionTag = ({
  label,
  className,
  ...props
}: VersionTagProps & ComponentProps<"span">) => (
  <span
    data-slot="version-tag"
    className={cn(
      "relative inline-flex h-5 shrink-0 items-center overflow-hidden rounded-full border border-zinc-800 bg-zinc-900 px-1.5 font-mono text-[10px] text-zinc-400",
      className,
    )}
    {...props}
  >
    <AnimatePresence initial={false} mode="popLayout">
      <motion.span
        key={label}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ bounce: 0.25, type: "spring", visualDuration: 0.3 }}
      >
        {label}
      </motion.span>
    </AnimatePresence>
  </span>
);

interface VersionScrubberProps {
  accent?: string;
  /** Continuous playhead position, shared with the wireframe it morphs. */
  head: MotionValue<number>;
  labels: string[];
  onRelease: (version: number) => void;
  onScrub: (position: number) => void;
  onStep: (version: number) => void;
  selected: number;
}

const GAP = 26;

/** A slider with one stop per version that can be dragged between stops. */
export const VersionScrubber = ({
  accent = "#60a5fa",
  className,
  disabled = false,
  head,
  labels,
  onRelease,
  onScrub,
  onStep,
  selected,
  ...props
}: VersionScrubberProps &
  Omit<ComponentProps<"div">, keyof VersionScrubberProps> & { disabled?: boolean }) => {
  const last = labels.length - 1;
  const left = useTransform(head, (value) => `${(value / Math.max(last, 1)) * 100}%`);
  const filled = useTransform(head, (value) => value / Math.max(last, 1));

  return (
    <div
      data-slot="version-scrubber"
      className={cn("max-w-full min-w-0 transition-opacity", disabled && "opacity-40", className)}
      style={{ width: Math.min(last * GAP, 156) + 16 }}
      {...props}
    >
      <Slider.Root
        disabled={disabled}
        min={0}
        max={Math.max(last, 1)}
        step={0.01}
        value={selected}
        onValueChange={(value, { reason }) => {
          if (reason === "drag" || reason === "track-press") {
            onScrub(value);

            return;
          }

          onStep(Math.min(Math.max(selected + Math.sign(value - selected), 0), last));
        }}
        onValueCommitted={(value, { reason }) => {
          if (reason === "drag" || reason === "track-press") {
            onRelease(Math.round(value));
          }
        }}
      >
        <Slider.Control className="flex h-8 cursor-grab touch-pan-y items-center px-2 select-none active:cursor-grabbing data-disabled:cursor-default">
          <Slider.Track className="relative h-px w-full bg-zinc-700">
            <motion.span
              aria-hidden
              className="absolute inset-0 origin-left bg-zinc-400"
              style={{ scaleX: filled }}
            />
            {labels.map((label, index) => (
              <span
                key={label}
                aria-hidden
                className={cn(
                  "absolute top-1/2 size-1.5 -translate-1/2 rounded-full transition-colors",
                  index <= selected ? "bg-zinc-300" : "bg-zinc-600",
                )}
                style={{ left: `${(index / Math.max(last, 1)) * 100}%` }}
              />
            ))}
            <motion.span
              aria-hidden
              className="absolute top-1/2 size-3 -translate-1/2 rounded-full border-2 border-zinc-950"
              style={{ backgroundColor: accent, boxShadow: `0 0 0 1px ${accent}`, left }}
            />
            <Slider.Thumb
              aria-label="Version"
              getAriaValueText={() => labels[selected] ?? ""}
              className="size-5 rounded-full outline-0 has-focus-visible:outline-2 has-focus-visible:outline-zinc-300"
            />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    </div>
  );
};
