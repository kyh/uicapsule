"use client";

import { Slider } from "@base-ui/react/slider";

import type { Performer } from "./performer";
import type { LaneId } from "./take";

import { LANE_STEP, useLane } from "./use-lane";

const percent = (value: number) => `${String(Math.round(value * 100))}%`;

interface LaneSliderProps {
  label: string;
  lane: LaneId;
  performer: Performer;
}

/** Keyboard and screen reader handle for a control that is dragged on its own surface. */
export const LaneSlider = ({ label, lane, performer }: LaneSliderProps) => {
  const { handleChange, handleKeyDown, handleKeyUp, value } = useLane(performer, lane);

  return (
    <Slider.Root
      className="sr-only"
      max={1}
      min={0}
      step={LANE_STEP}
      largeStep={0.1}
      value={value}
      onValueChange={handleChange}
      onKeyDownCapture={handleKeyDown}
      onKeyUpCapture={handleKeyUp}
    >
      <Slider.Control>
        <Slider.Track>
          <Slider.Thumb aria-label={label} getAriaValueText={(_text, at) => percent(at)} />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
};
