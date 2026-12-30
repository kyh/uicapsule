"use client";

import { useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";
import { Button } from "@base-ui/react/button";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

import { usePlaneDrag } from "./use-plane-drag";

interface Pose {
  rotateX: number;
  rotateY: number;
  rotateZ: number;
  x: number;
  y: number;
  z: number;
}

const SIZE = 126;
const SLOT = { x: 230 - SIZE / 2, y: 296 - SIZE / 2 };
const REACH = 74;
const FACE_Z = 100;
const BEHIND = -3;

const DESK: Pose = { rotateX: 9, rotateY: 6, rotateZ: 5, x: 366, y: 326, z: 70 };
const ALIGNED: Pose = { rotateX: 87, rotateY: 0, rotateZ: 0, x: SLOT.x, y: SLOT.y, z: 176 };
const INSIDE: Pose = { ...ALIGNED, z: 30 };

const units = (value: number) => `calc(var(--spacing) * ${value.toFixed(2)})`;

const usePose = (start: Pose) => {
  const rotateX = useMotionValue(start.rotateX);
  const rotateY = useMotionValue(start.rotateY);
  const rotateZ = useMotionValue(start.rotateZ);
  const left = useMotionValue(start.x);
  const top = useMotionValue(start.y);
  const depth = useMotionValue(start.z);

  const values = useMemo(
    () => ({ rotateX, rotateY, rotateZ, x: left, y: top, z: depth }),
    [depth, left, rotateX, rotateY, rotateZ, top],
  );

  const x = useTransform(left, units);
  const y = useTransform(top, units);
  const z = useTransform(depth, units);

  const transform = useTransform(
    () =>
      `translate3d(${x.get()}, ${y.get()}, ${z.get()}) rotateX(${rotateX.get()}deg) rotateY(${rotateY.get()}deg) rotateZ(${rotateZ.get()}deg)`,
  );

  return { transform, values };
};

type PoseValues = ReturnType<typeof usePose>["values"];

const glide = async (values: PoseValues, pose: Pose, still: boolean, duration: number) => {
  const transition = still ? { duration: 0 } : { bounce: 0.12, duration, type: "spring" as const };

  return await Promise.all([
    animate(values.rotateX, pose.rotateX, transition),
    animate(values.rotateY, pose.rotateY, transition),
    animate(values.rotateZ, pose.rotateZ, transition),
    animate(values.x, pose.x, transition),
    animate(values.y, pose.y, transition),
    animate(values.z, pose.z, transition),
  ]);
};

const nearSlot = (x: number, y: number) => Math.hypot(x - SLOT.x, y - SLOT.y) < REACH;

interface FigFloppyProps {
  inserted: boolean;
  label: string;
  onGrabChange: (grabbed: boolean) => void;
  onInsert: () => void;
  pitch: MotionValue<number>;
  plane: RefObject<HTMLElement | null>;
  turn: MotionValue<number>;
}

export const FigFloppy = ({
  inserted,
  label,
  onGrabChange,
  onInsert,
  pitch,
  plane,
  turn,
}: FigFloppyProps) => {
  const still = useReducedMotion() ?? false;
  const startDrag = usePlaneDrag(plane, 360);
  const { transform, values } = usePose(DESK);
  const shown = useRef(inserted);
  const visibility = useTransform(values.z, (z) => (z <= INSIDE.z + 2 ? "hidden" : "visible"));

  const clipPath = useTransform(() => {
    const swallowed = SIZE / 2 + FACE_Z - values.z.get();

    return values.rotateX.get() > 60 && swallowed > 0 ? `inset(${units(swallowed)} 0 0 0)` : "none";
  });

  const zIndex = useTransform(() =>
    values.z.get() <= DESK.z + 1 && values.rotateX.get() < 60 && turn.get() > BEHIND ? -1 : 1,
  );

  useEffect(() => {
    let current = shown.current !== inserted;
    shown.current = inserted;

    const run = async () => {
      if (!current) {
        return;
      }

      await glide(values, ALIGNED, still, inserted ? 0.75 : 0.45);

      if (current) {
        await glide(values, inserted ? INSIDE : DESK, still, inserted ? 0.45 : 0.75);
      }
    };

    void run();

    return () => {
      current = false;
    };
  }, [inserted, still, values]);

  return (
    <motion.div
      style={{ rotateX: pitch, rotateY: turn, zIndex }}
      className="pointer-events-none absolute top-34 left-104 h-440 w-360 transform-3d"
    >
      <motion.div
        data-slot="fig-floppy"
        style={{ clipPath, transform, visibility }}
        className="pointer-events-auto absolute top-0 left-0 size-126"
      >
        <Button
          aria-label={`Insert floppy disk ${label}`}
          disabled={inserted}
          onClick={onInsert}
          onPointerDown={(event) => {
            const origin = { x: values.x.get(), y: values.y.get() };
            startDrag(event, {
              onEnd: () => {
                onGrabChange(false);

                if (nearSlot(values.x.get(), values.y.get())) {
                  onInsert();
                } else {
                  void glide(values, DESK, still, 0.6);
                }
              },
              onMove: (offset) => {
                const x = origin.x + offset.x;
                const y = origin.y + offset.y;
                const near = nearSlot(x, y);
                values.x.set(x);
                values.y.set(y);
                void animate(values.rotateX, near ? 74 : 4, { duration: still ? 0 : 0.2 });
              },
              onStart: () => {
                onGrabChange(true);
                void animate(values.z, 190, { duration: still ? 0 : 0.2 });
                void animate(values.rotateY, 0, { duration: still ? 0 : 0.2 });
                void animate(values.rotateZ, 0, { duration: still ? 0 : 0.2 });
              },
            });
          }}
          className="group/disk absolute inset-0 cursor-grab touch-none outline-0 active:cursor-grabbing"
        >
          <span className="absolute inset-0 rounded-[--spacing(3)] bg-[linear-gradient(135deg,#34343a,#1c1c20_60%)] shadow-[inset_0_0_0_--spacing(1)_rgb(255_255_255/0.08),0_--spacing(4)_--spacing(8)_rgb(0_0_0/0.18)] transition-transform duration-200 ease-out group-hover/disk:-translate-y-3 group-focus-visible/disk:outline-[length:--spacing(2)] group-focus-visible/disk:outline-offset-[--spacing(2)] group-focus-visible/disk:outline-[#2B6CB0]">
            <span className="absolute inset-x-10 top-8 flex h-34 flex-col justify-between overflow-hidden bg-[#F0EDE0] p-4 text-left font-mono text-[length:--spacing(8)] leading-none font-bold text-[#222]">
              {label}
              <span className="block h-10 border-y-[length:--spacing(1)] border-[#C05621]/60" />
            </span>
            <span className="absolute top-52 left-1/2 size-32 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,var(--page)_38%,#0c0c0e_40%,#0c0c0e_54%,#6b5a4a_56%)]" />
            <span className="absolute bottom-7 left-1/2 h-28 w-9 -translate-x-1/2 rounded-full bg-[#6b5a4a] shadow-[inset_0_--spacing(1)_--spacing(2)_#000]" />
            <span className="absolute top-46 right-0 h-10 w-4 bg-(--page)" />
          </span>
        </Button>
      </motion.div>
    </motion.div>
  );
};
