"use client";

import type { ComponentProps } from "react";
import { cn } from "cn";
import { AnimatePresence, motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

import { useKeypad } from "./keypad-context";
import { formatDegrees, formatFocus, formatZoom } from "./pose";
import { Scene } from "./scene";

const CORNERS = [
  "top-3 left-3 rounded-tl-sm border-t-[1.5px] border-l-[1.5px]",
  "top-3 right-3 rounded-tr-sm border-t-[1.5px] border-r-[1.5px]",
  "bottom-3 left-3 rounded-bl-sm border-b-[1.5px] border-l-[1.5px]",
  "right-3 bottom-3 rounded-br-sm border-r-[1.5px] border-b-[1.5px]",
] as const;

const RETICLE = [
  "top-0 left-0 rounded-tl-[3px] border-t-[1.5px] border-l-[1.5px]",
  "top-0 right-0 rounded-tr-[3px] border-t-[1.5px] border-r-[1.5px]",
  "bottom-0 left-0 rounded-bl-[3px] border-b-[1.5px] border-l-[1.5px]",
  "right-0 bottom-0 rounded-br-[3px] border-r-[1.5px] border-b-[1.5px]",
] as const;

const Reticle = () => {
  const { pose, scene } = useKeypad();

  const miss = useTransform(pose.focus, (focus) =>
    Math.min(
      1,
      Math.max(0, Math.min(...scene.map(({ depth }) => Math.abs(depth - focus))) - 0.03) * 9,
    ),
  );

  const scale = useTransform(miss, [0, 1], [1, 1.24]);
  const opacity = useTransform(miss, [0, 1], [1, 0.55]);

  return (
    <motion.div
      className="absolute top-1/2 left-1/2 h-14 w-18 -translate-x-1/2 -translate-y-1/2 *:absolute *:size-2.5 *:border-white"
      style={{ opacity, scale }}
    >
      {RETICLE.map((corner) => (
        <span key={corner} className={corner} />
      ))}
    </motion.div>
  );
};

const Shutter = ({ id }: { id: number }) => (
  <>
    {["top-0 origin-top", "bottom-0 origin-bottom"].map((side) => (
      <motion.span
        key={`${String(id)}-${side}`}
        initial={{ scaleY: 0 }}
        animate={{ scaleY: [0, 1, 1, 0] }}
        transition={{ duration: 0.34, ease: "easeInOut", times: [0, 0.3, 0.45, 1] }}
        className={cn("absolute inset-x-0 h-[51%] bg-[#111]", side)}
      />
    ))}
  </>
);

const LastShot = () => {
  const { aperture, reduceMotion, scene, shot } = useKeypad();

  return (
    <>
      <AnimatePresence>
        {shot ? (
          <motion.div
            key={shot.id}
            data-slot="camera-keypad-shot"
            initial={{ opacity: 1, scale: reduceMotion ? 0.22 : 1 }}
            animate={{ opacity: [1, 1, 0], scale: 0.22 }}
            exit={{ opacity: 0, transition: { delay: 0.4, duration: 0.2 } }}
            transition={{
              opacity: { duration: 5, times: [0, 0.94, 1] },
              scale: { bounce: 0.18, delay: 0.16, type: "spring", visualDuration: 0.42 },
            }}
            className="absolute inset-5 origin-bottom-right overflow-hidden rounded-3xl bg-white shadow-[0_12px_60px_rgb(0_0_0/0.35)] ring-8 ring-white"
          >
            <Scene aperture={aperture} layers={scene} pose={shot.pose} />
          </motion.div>
        ) : null}
      </AnimatePresence>
      {shot && !reduceMotion ? <Shutter key={shot.id} id={shot.id} /> : null}
    </>
  );
};

interface ReadoutProps {
  format: (value: number) => string;
  label: string;
  value: MotionValue<number>;
}

const Readout = ({ format, label, value }: ReadoutProps) => {
  const text = useTransform(value, format);

  return (
    <span className="flex min-w-0 flex-col gap-0.5 @md/finder:flex-row @md/finder:gap-1.5">
      <span className="text-(--pad-muted)">{label}</span>
      <motion.span className="min-w-[5.5ch] font-semibold tabular-nums">{text}</motion.span>
    </span>
  );
};

export const CameraKeypadViewfinder = ({ className, ...props }: ComponentProps<"div">) => {
  const { aperture, pose, scene, sceneLabel } = useKeypad();

  return (
    <div
      data-slot="camera-keypad-viewfinder"
      className={cn(
        "@container/finder flex min-w-0 flex-col rounded-2xl border border-black/3 bg-(--pad-color) p-3 text-(--pad-ink) shadow-[0_4px_24px_rgb(0_0_0/0.04),0_1px_2px_rgb(0_0_0/0.02),inset_0_1px_0_rgb(255_255_255/0.8)]",
        className,
      )}
      {...props}
    >
      <figure className="relative isolate min-h-44 flex-1 overflow-hidden rounded-lg bg-[#dfe3df]">
        <figcaption className="sr-only">{sceneLabel}</figcaption>
        <Scene aperture={aperture} layers={scene} pose={pose} />
        <div className="absolute inset-0 *:absolute *:border-white/80">
          {CORNERS.map((corner) => (
            <span key={corner} className={cn("size-4", corner)} />
          ))}
        </div>
        <Reticle />
        <LastShot />
        <span className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08),inset_0_2px_6px_rgb(0_0_0/0.14)]" />
      </figure>
      <div aria-hidden className="flex justify-between gap-3 px-1 pt-3 pb-0.5 text-[11px]/3.5">
        <Readout format={formatDegrees} label="Pan" value={pose.pan} />
        <Readout format={formatDegrees} label="Tilt" value={pose.tilt} />
        <Readout format={formatZoom} label="Zoom" value={pose.zoom} />
        <Readout format={formatFocus} label="Focus" value={pose.focus} />
      </div>
    </div>
  );
};
