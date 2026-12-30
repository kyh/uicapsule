"use client";

import type { ComponentProps } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Download,
  Minus,
  Plus,
  Video,
} from "lucide-react";
import { cn } from "cn";
import { AnimatePresence, motion, useTransform } from "motion/react";

import { Key } from "./key";
import { useKeypad } from "./keypad-context";
import { formatDegrees } from "./pose";

const PanTiltReadout = ({ restLabel }: { restLabel: string }) => {
  const { pose } = useKeypad();

  const text = useTransform(() => {
    const pan = formatDegrees(pose.pan.get());
    const tilt = formatDegrees(pose.tilt.get());

    return pan === "0.0°" && tilt === "0.0°" ? restLabel : `${pan} / ${tilt}`;
  });

  return <motion.span className="tabular-nums">{text}</motion.span>;
};

const GroupLabel = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn("mb-3 flex justify-between text-[11px]/3.5 text-(--pad-muted)", className)}
    {...props}
  />
);

const DirectionPad = () => {
  const { saved } = useKeypad();

  return (
    <fieldset
      aria-label="Pan and tilt"
      className="flex justify-center rounded-xl border border-black/3 bg-black/2 p-3 shadow-[inset_0_2px_4px_rgb(0_0_0/0.02)]"
    >
      <div className="grid grid-cols-[repeat(3,44px)] grid-rows-[repeat(3,44px)] gap-1.5">
        <Key id="up" aria-label="Tilt up" className="col-start-2 row-start-1 rounded-b-md">
          <ChevronUp />
        </Key>
        <Key id="left" aria-label="Pan left" className="col-start-1 row-start-2 rounded-r-md">
          <ChevronLeft />
        </Key>
        <Key
          id="center"
          aria-label={saved ? "Return to saved position" : "Recenter"}
          tone="center"
          depth={0.67}
          className="col-start-2 row-start-2 rounded-md"
        >
          <Circle className={cn("size-1.5! stroke-4!", saved && "fill-current")} />
        </Key>
        <Key id="right" aria-label="Pan right" className="col-start-3 row-start-2 rounded-l-md">
          <ChevronRight />
        </Key>
        <Key id="down" aria-label="Tilt down" className="col-start-2 row-start-3 rounded-t-md">
          <ChevronDown />
        </Key>
      </div>
    </fieldset>
  );
};

interface RockerProps extends ComponentProps<"fieldset"> {
  label: string;
}

const Rocker = ({ children, label, ...props }: RockerProps) => (
  <fieldset aria-label={label} {...props}>
    <div
      aria-hidden
      className="mb-1.5 text-center text-[10px]/3.5 tracking-wider text-(--pad-muted) uppercase"
    >
      {label}
    </div>
    <div className="flex flex-col gap-0.5 rounded-(--key-radius) border border-black/4 bg-black/3 p-1 pb-1.5 shadow-[inset_0_2px_4px_rgb(0_0_0/0.04),0_1px_0_#fff]">
      {children}
    </div>
  </fieldset>
);

const SaveKey = ({ label, savedLabel }: { label: string; savedLabel: string }) => {
  const { reduceMotion, saveCount } = useKeypad();

  return (
    <Key id="save" className="h-9 flex-1">
      <span className="grid place-items-center *:col-start-1 *:row-start-1">
        <motion.span
          key={`label-${String(saveCount)}`}
          initial={saveCount > 0 && !reduceMotion ? { opacity: 0, y: 6 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: saveCount > 0 ? 1.4 : 0, duration: 0.2 }}
          className="flex items-center gap-1.5"
        >
          <Download className="size-3.5!" />
          <span>{label}</span>
        </motion.span>
        <AnimatePresence>
          {saveCount > 0 ? (
            <motion.span
              key={saveCount}
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0] }}
              transition={{ duration: 1.5, times: [0, 0.08, 0.9, 1] }}
              className="flex items-center gap-1.5"
            >
              <Check className="size-3.5!" />
              <span>{savedLabel}</span>
            </motion.span>
          ) : null}
        </AnimatePresence>
      </span>
    </Key>
  );
};

export interface CameraKeypadPanelProps {
  focusLabel?: string;
  panTiltLabel?: string;
  /** Shown beside the pan and tilt label while the head is at its origin. */
  restLabel?: string;
  saveLabel?: string;
  savedLabel?: string;
  snapshotLabel?: string;
  status?: string;
  title?: string;
  zoomLabel?: string;
}

export const CameraKeypadPanel = ({
  className,
  focusLabel = "Focus",
  panTiltLabel = "Pan / Tilt",
  restLabel = "Local",
  saveLabel = "Save Pos",
  savedLabel = "Saved",
  snapshotLabel = "Snapshot",
  status = "Online",
  title = "Camera System",
  zoomLabel = "Zoom",
  ...props
}: CameraKeypadPanelProps & Omit<ComponentProps<"div">, keyof CameraKeypadPanelProps>) => (
  <div
    data-slot="camera-keypad-panel"
    className={cn(
      "w-80 shrink-0 rounded-2xl border border-black/3 bg-(--pad-color) p-5 text-(--pad-ink) shadow-[0_4px_24px_rgb(0_0_0/0.04),0_1px_2px_rgb(0_0_0/0.02),inset_0_1px_0_rgb(255_255_255/0.8)]",
      className,
    )}
    {...props}
  >
    <div className="mb-6 flex h-7 items-start justify-between gap-4 border-b border-black/5 text-[11px]/3.5">
      <span className="truncate text-(--pad-muted)">{title}</span>
      <span className="flex max-w-1/2 items-center gap-1.5 font-semibold">
        <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-current motion-reduce:animate-none" />
        <span className="truncate">{status}</span>
      </span>
    </div>

    <GroupLabel>
      <span>{panTiltLabel}</span>
      <PanTiltReadout restLabel={restLabel} />
    </GroupLabel>
    <DirectionPad />

    <div className="mt-6 grid grid-cols-2 gap-3">
      <Rocker label={zoomLabel}>
        <Key id="zoomIn" aria-label="Zoom in" depth={0.67} className="h-9 rounded-b-xs">
          <Plus />
        </Key>
        <Key id="zoomOut" aria-label="Zoom out" depth={0.67} className="h-9 rounded-t-xs">
          <Minus />
        </Key>
      </Rocker>
      <Rocker label={focusLabel}>
        <Key id="focusNear" aria-label="Focus near" depth={0.67} className="h-9 rounded-b-xs">
          <Circle className="size-3! stroke-[2.4]!" />
        </Key>
        <Key id="focusFar" aria-label="Focus far" depth={0.67} className="h-9 rounded-t-xs">
          <Circle className="size-1.5! stroke-4!" />
        </Key>
      </Rocker>
    </div>

    <div className="mt-6 flex gap-2 border-t border-black/5 pt-4 pb-0.5 text-[10px] font-medium tracking-wide">
      <SaveKey label={saveLabel} savedLabel={savedLabel} />
      <Key
        id="snapshot"
        tone="dark"
        className="h-9 flex-1 text-[oklch(from_var(--action-color)_clamp(0,(0.65-l)*1000,1)_0_0)]"
      >
        <Video className="size-3.5!" />
        <span>{snapshotLabel}</span>
      </Key>
    </div>
  </div>
);
