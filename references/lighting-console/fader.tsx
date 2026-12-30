"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { Slider } from "@base-ui/react/slider";
import { Toggle } from "@base-ui/react/toggle";
import { cn } from "cn";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { DeskLabel } from "./desk-label";
import { DMX_MAX, GEL_GRADIENT, gelCss } from "./look";
import type { DeskPage } from "./use-desk";

interface FaderProps {
  channel: string;
  held: boolean;
  /** Live value of the lane this fader rides, 0 to 1. */
  lane: MotionValue<number>;
  onHeldChange: (held: boolean) => void;
  onLaneChange: (value: number, smooth: boolean) => void;
  page: DeskPage;
  /** Where the fader is headed, 0 to 1. */
  value: number;
}

export const Fader = ({
  channel,
  className,
  held,
  lane,
  onHeldChange,
  onLaneChange,
  page,
  value,
  ...props
}: FaderProps & Omit<ComponentProps<"div">, keyof FaderProps>) => {
  const position = useMotionValue(lane.get());
  const laneRef = useRef(lane);
  const travel = useTransform(() => `${(1 - position.get()) * 100}%`);
  const gel = useTransform(() => gelCss(position.get()));
  const isGel = page === "gel";

  useEffect(() => {
    const isSwap = laneRef.current !== lane;
    laneRef.current = lane;

    const slide = isSwap
      ? animate(position, lane.get(), { bounce: 0.16, type: "spring", visualDuration: 0.34 })
      : null;

    const unfollow = lane.on("change", (next) => {
      slide?.stop();
      position.set(next);
    });

    return () => {
      slide?.stop();
      unfollow();
    };
  }, [lane, position]);

  return (
    <div
      data-slot="fader"
      className={cn("flex min-h-0 flex-1 flex-col items-center gap-3", className)}
      {...props}
    >
      <DeskLabel>{channel}</DeskLabel>
      <Slider.Root
        className="group/fader relative min-h-0 flex-1"
        largeStep={25}
        max={DMX_MAX}
        min={0}
        orientation="vertical"
        thumbAlignment="edge-client-only"
        value={Math.round(value * DMX_MAX)}
        onValueChange={(next, { reason }) => {
          onLaneChange(next / DMX_MAX, reason !== "drag");
        }}
      >
        <Slider.Control className="flex h-full w-9 cursor-grab touch-none justify-center data-dragging:cursor-grabbing md:w-11">
          <Slider.Track className="h-full w-4 rounded-lg bg-[#d6d6d8] shadow-[inset_0_2px_6px_rgb(0_0_0/0.15)]">
            <span
              aria-hidden="true"
              className="absolute inset-y-2.5 left-1/2 w-0.5 -translate-x-1/2 bg-black/10"
            />
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-y-2.5 left-1/2 w-1.5 -translate-x-1/2 rounded-full opacity-0 transition-opacity duration-300",
                isGel && "opacity-100",
              )}
              style={{ background: GEL_GRADIENT }}
            />
            <Slider.Thumb
              aria-label={`Channel ${channel} ${isGel ? "gel" : "level"}`}
              className="h-[54px] w-9 outline-0"
            />
          </Slider.Track>
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 bottom-[54px]"
            style={{ y: travel }}
          >
            <span className="absolute top-0 left-1/2 flex h-[54px] w-8 -translate-x-1/2 items-center justify-center rounded-lg bg-[#f0f0f2] shadow-[0_4px_8px_rgb(0_0_0/0.15),0_2px_0_#c2c2c4] transition-[background-color,box-shadow] duration-150 group-hover/fader:bg-[#f7f7f8] group-has-[input:focus-visible]/fader:outline-2 group-has-[input:focus-visible]/fader:outline-offset-2 group-has-[input:focus-visible]/fader:outline-[#1e3246] group-data-dragging/fader:shadow-[0_7px_14px_rgb(0_0_0/0.22),0_2px_0_#c2c2c4] md:w-9">
              <span className="h-0.5 w-5 bg-[#ccc] shadow-[0_2px_0_#fff]" />
              <motion.span
                className={cn(
                  "absolute h-1.5 w-5 rounded-full opacity-0 transition-opacity duration-300",
                  isGel && "opacity-100",
                )}
                style={{ backgroundColor: gel }}
              />
            </span>
          </motion.span>
        </Slider.Control>
      </Slider.Root>
      <Toggle
        aria-label={`Hold channel ${channel} at full`}
        className="group/latch relative flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#1a1a1a] shadow-[0_2px_0_#000] outline-0 transition-[translate,box-shadow] duration-75 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#1e3246] active:translate-y-0.5 active:shadow-none"
        pressed={held}
        onPressedChange={onHeldChange}
      >
        <span className="size-2 rounded-full bg-[#333] shadow-[inset_0_1px_2px_rgb(0_0_0/0.5)] transition-[background-color,box-shadow] duration-200 group-data-pressed/latch:bg-(--led) group-data-pressed/latch:shadow-[0_0_8px_var(--led),inset_0_-1px_2px_rgb(255_255_255/0.4)]" />
      </Toggle>
    </div>
  );
};
