"use client";

import type { ReactNode } from "react";
import { Slider } from "@base-ui/react/slider";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";

import { schedules } from "./trainer";
import type { Hyperparameters, Schedule } from "./trainer";

const SCHEDULE_ART = {
  cosine: { label: "Cosine", path: "M0 11 C5 11 5 1 10 1 S15 11 20 11" },
  step: { label: "Step", path: "M0 11H5V1H15V11H20" },
  triangle: { label: "Triangle", path: "M0 11 10 1 20 11" },
} satisfies Record<Schedule, { label: string; path: string }>;

const FIELDS = [
  {
    digits: 3,
    key: "learningRate",
    label: "L_RATE",
    max: 0.1,
    min: 0.001,
    name: "Learning rate",
    step: 0.001,
  },
  { digits: 2, key: "decay", label: "DECAY", max: 1, min: 0.1, name: "Weight decay", step: 0.01 },
  { digits: 0, key: "momentum", label: "MOMTM", max: 255, min: 0, name: "Momentum", step: 1 },
  { digits: 0, key: "batch", label: "BATCH", max: 128, min: 16, name: "Batch size", step: 1 },
] as const;

export const SectionLabel = ({ children }: { children: ReactNode }) => (
  <div className="flex h-[2.64em] shrink-0 items-center justify-between gap-[1em] border-b border-(--ht-line) px-[1.45em] text-(--ht-ink) uppercase">
    {children}
  </div>
);

interface ParameterPanelProps {
  onChange: (parameters: Hyperparameters) => void;
  parameters: Hyperparameters;
}

export const ParameterPanel = ({ onChange, parameters }: ParameterPanelProps) => (
  <div data-slot="hex-telemetry-parameters">
    <SectionLabel>
      <span>Hyperparameters</span>
      <ToggleGroup
        aria-label="Learning rate schedule"
        value={[parameters.schedule]}
        onValueChange={([next]) => {
          const schedule = schedules.find((option) => option === next);

          if (schedule !== undefined) {
            onChange({ ...parameters, schedule });
          }
        }}
        className="-mr-[0.55em] flex"
      >
        {schedules.map((schedule) => (
          <Toggle
            key={schedule}
            value={schedule}
            aria-label={SCHEDULE_ART[schedule].label}
            className="flex h-[2.4em] items-center px-[0.55em] opacity-35 outline-0 -outline-offset-4 outline-(--ht-ink) transition-opacity duration-200 hover:opacity-70 focus-visible:outline-1 data-pressed:opacity-100"
          >
            <svg aria-hidden="true" viewBox="0 0 20 12" className="h-[1.09em] w-[1.82em]">
              <path
                d={SCHEDULE_ART[schedule].path}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
              />
            </svg>
          </Toggle>
        ))}
      </ToggleGroup>
    </SectionLabel>
    <div className="grid grid-cols-2">
      {FIELDS.map(({ digits, key, label, max, min, name, step }) => (
        <Slider.Root
          key={key}
          min={min}
          max={max}
          step={step}
          value={parameters[key]}
          onValueChange={(value) => {
            onChange({ ...parameters, [key]: value });
          }}
          className="flex flex-col gap-[0.4em] border-r border-b border-(--ht-line) px-[1.45em] py-[0.9em] even:border-r-0"
        >
          <div className="flex justify-between">
            <span className="text-(--ht-dim)">{label}</span>
            <span className="text-(--ht-ink)">{parameters[key].toFixed(digits)}</span>
          </div>
          <Slider.Control
            className="group flex h-[1.9em] cursor-pointer items-center"
            style={{ touchAction: "pan-y" }}
          >
            <Slider.Track className="h-px w-full bg-(--ht-dim)">
              <Slider.Thumb
                aria-label={name}
                className="flex size-[0.91em] items-center justify-center rounded-full border border-(--ht-ink) bg-(--ht-ground) outline-0 outline-offset-3 outline-(--ht-ink) transition-[scale] duration-150 group-hover:scale-125 after:size-0.5 after:rounded-full after:bg-(--ht-ink) has-focus-visible:outline-1 data-dragging:scale-140"
              />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      ))}
    </div>
  </div>
);
