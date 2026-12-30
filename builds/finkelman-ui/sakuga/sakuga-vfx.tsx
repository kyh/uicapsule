"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { flushSync } from "react-dom";
import { cn } from "cn";

import { FinkelmanTile, TILE_GRID } from "../finkelman-tile";
import { SakugaButton } from "./sakuga-button";
import { clamp, later, onFrame } from "./sakuga-core";
import {
  SakugaAccordion,
  SakugaAccordionContent,
  SakugaAccordionItem,
  SakugaAccordionTrigger,
} from "./sakuga-accordion";
import { SakugaCheckbox } from "./sakuga-checkbox";
import { SakugaChips, SakugaChipsInput, SakugaChipsList } from "./sakuga-chips";
import { SakugaInput } from "./sakuga-input";
import { SakugaProgress } from "./sakuga-progress";
import { SakugaRadioGroup, SakugaRadioGroupItem } from "./sakuga-radio-group";
import { SakugaRating } from "./sakuga-rating";
import {
  SakugaSelect,
  SakugaSelectContent,
  SakugaSelectItem,
  SakugaSelectTrigger,
  SakugaSelectValue,
} from "./sakuga-select";
import { SakugaSlider } from "./sakuga-slider";
import {
  SakugaNumberField,
  SakugaNumberFieldDecrement,
  SakugaNumberFieldGroup,
  SakugaNumberFieldIncrement,
  SakugaNumberFieldInput,
} from "./sakuga-number-field";
import { SakugaTabs, SakugaTabsList, SakugaTabsTrigger } from "./sakuga-tabs";
import { SakugaToaster, sakugaToast } from "./sakuga-toast";
import { SakugaSwitch } from "./sakuga-switch";
import { SakugaTooltip, SakugaTooltipContent, SakugaTooltipTrigger } from "./sakuga-tooltip";
import { FONT_BODY, SakugaStyle } from "./sakuga-react";

const PrimaryTile = () => {
  const [done, setDone] = useState(false);
  const run = useRef(0);

  return (
    <FinkelmanTile title="Primary button" item="sakuga-vfx/button">
      <SakugaButton
        done={done}
        onClick={() => {
          run.current += 1;
          setDone(false);
          later(760, () => {
            const n = run.current;
            flushSync(() => {
              setDone(true);
            });
            later(1800, () => {
              if (n === run.current) {
                flushSync(() => {
                  setDone(false);
                });
              }
            });
          });
        }}
      >
        Confirm
      </SakugaButton>
    </FinkelmanTile>
  );
};

const ToastTile = () => (
  <FinkelmanTile title="Toast" item="sakuga-vfx/toast">
    <div className="relative grid justify-items-center gap-[22px]">
      <SakugaButton
        variant="secondary"
        onClick={() => {
          sakugaToast("Saved successfully!");
        }}
      >
        Save
      </SakugaButton>
      <SakugaToaster />
    </div>
  </FinkelmanTile>
);

const STAGES = [
  { label: "Key frames", value: "key" },
  { label: "In-betweens", value: "inbetween" },
  { label: "Clean-up", value: "cleanup" },
  { label: "Paint", value: "paint" },
];

const LoadingDemo = () => {
  const [value, setValue] = useState(0);
  const demo = useRef({ at: 0, doneAt: 0, goal: 0, t: 0 });
  useLayoutEffect(
    () =>
      onFrame((dt) => {
        const d = demo.current;
        d.t += dt;

        if (d.doneAt) {
          if (d.t - d.doneAt > 3.6) {
            d.doneAt = 0;
            d.goal = 0;
            d.at = 0;
            flushSync(() => {
              setValue(0);
            });
          }

          return;
        }

        d.goal = Math.min(
          1,
          d.goal + dt * (0.14 + 0.115 * Math.sin(d.t * 2.1) + 0.07 * Math.sin(d.t * 4.7)),
        );
        const next = Math.max(d.goal, d.at);

        if (d.at < d.goal) {
          d.at = Math.min(d.goal, d.at + dt * clamp((d.goal - d.at) * 3, 0.12, 0.9));
        }

        flushSync(() => {
          setValue(next);
        });
      }),
    [],
  );

  return (
    <SakugaProgress
      min={0}
      max={1}
      value={value}
      aria-label="Loading"
      className="cursor-pointer"
      onDone={() => {
        demo.current.doneAt = demo.current.t;
      }}
      onClick={() => {
        demo.current.doneAt = 0;
        demo.current.goal = 0;
        demo.current.at = 0;
        setValue(0);
      }}
    />
  );
};

/** Sakuga VFX, as React, in the gallery's grid. */
export const SakugaVfx = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    data-slot="sakuga-vfx"
    className={cn(TILE_GRID, "text-(--sk-ink)", FONT_BODY, className)}
    {...props}
  >
    <SakugaStyle />
    <PrimaryTile />
    <FinkelmanTile title="Secondary button" item="sakuga-vfx/button">
      <SakugaButton variant="secondary">Cancel</SakugaButton>
    </FinkelmanTile>
    <FinkelmanTile title="Switch" item="sakuga-vfx/toggle">
      <SakugaSwitch aria-label="Notifications" className="my-0" />
    </FinkelmanTile>
    <FinkelmanTile title="Slider" item="sakuga-vfx/slider">
      <SakugaSlider defaultValue={30} aria-label="Volume" />
    </FinkelmanTile>
    <FinkelmanTile title="Checkbox" item="sakuga-vfx/checkbox">
      <label
        htmlFor="sk-remember"
        className="flex cursor-pointer items-center gap-[12px] text-[15px] leading-[1.4] font-medium text-(--sk-ink) select-none"
      >
        <SakugaCheckbox id="sk-remember" />
        Remember me
      </label>
    </FinkelmanTile>
    <FinkelmanTile title="Radio group" item="sakuga-vfx/radio">
      <SakugaRadioGroup
        aria-label="Plan"
        defaultValue="a"
        className="text-[15px] leading-[1.4] font-medium text-(--sk-ink)"
      >
        <label
          htmlFor="sk-plan-a"
          className="flex cursor-pointer items-center gap-[12px] select-none"
        >
          <SakugaRadioGroupItem id="sk-plan-a" value="a" />
          Option A
        </label>
        <label
          htmlFor="sk-plan-b"
          className="flex cursor-pointer items-center gap-[12px] select-none"
        >
          <SakugaRadioGroupItem id="sk-plan-b" value="b" />
          Option B
        </label>
      </SakugaRadioGroup>
    </FinkelmanTile>
    <FinkelmanTile title="Input" item="sakuga-vfx/input">
      <SakugaInput aria-label="Text" placeholder="Type something" autoComplete="off" />
    </FinkelmanTile>
    <FinkelmanTile title="Tabs" item="sakuga-vfx/tabs">
      <SakugaTabs defaultValue="home">
        <SakugaTabsList aria-label="Sections">
          <SakugaTabsTrigger value="home">Home</SakugaTabsTrigger>
          <SakugaTabsTrigger value="profile">Profile</SakugaTabsTrigger>
          <SakugaTabsTrigger value="settings">Settings</SakugaTabsTrigger>
        </SakugaTabsList>
      </SakugaTabs>
    </FinkelmanTile>
    <FinkelmanTile title="Progress" item="sakuga-vfx/progress">
      <LoadingDemo />
    </FinkelmanTile>
    <FinkelmanTile title="Rating" item="sakuga-vfx/rating">
      <SakugaRating aria-label="Rating" />
    </FinkelmanTile>
    <ToastTile />
    <FinkelmanTile title="Tooltip" item="sakuga-vfx/tooltip">
      <SakugaTooltip>
        <SakugaTooltipTrigger aria-label="Help">?</SakugaTooltipTrigger>
        <SakugaTooltipContent>Helpful hint!</SakugaTooltipContent>
      </SakugaTooltip>
    </FinkelmanTile>
    <FinkelmanTile title="Number field" item="sakuga-vfx/stepper">
      <SakugaNumberField defaultValue={5} min={0} max={9}>
        <SakugaNumberFieldGroup>
          <SakugaNumberFieldDecrement />
          <SakugaNumberFieldInput aria-label="Copies" />
          <SakugaNumberFieldIncrement />
        </SakugaNumberFieldGroup>
      </SakugaNumberField>
    </FinkelmanTile>
    <FinkelmanTile title="Select" item="sakuga-vfx/select">
      <SakugaSelect defaultValue="key" items={STAGES}>
        <SakugaSelectTrigger aria-label="Stage">
          <SakugaSelectValue />
        </SakugaSelectTrigger>
        <SakugaSelectContent>
          {STAGES.map((stage) => (
            <SakugaSelectItem key={stage.value} value={stage.value}>
              {stage.label}
            </SakugaSelectItem>
          ))}
        </SakugaSelectContent>
      </SakugaSelect>
    </FinkelmanTile>
    <FinkelmanTile title="Accordion" item="sakuga-vfx/accordion">
      <SakugaAccordion className="self-start">
        <SakugaAccordionItem>
          <SakugaAccordionTrigger>Shipping</SakugaAccordionTrigger>
          <SakugaAccordionContent>Tracked, and out in two days.</SakugaAccordionContent>
        </SakugaAccordionItem>
        <SakugaAccordionItem>
          <SakugaAccordionTrigger>Returns</SakugaAccordionTrigger>
          <SakugaAccordionContent>Thirty days to send it back.</SakugaAccordionContent>
        </SakugaAccordionItem>
        <SakugaAccordionItem>
          <SakugaAccordionTrigger>Warranty</SakugaAccordionTrigger>
          <SakugaAccordionContent>Two years, parts and labour.</SakugaAccordionContent>
        </SakugaAccordionItem>
      </SakugaAccordion>
    </FinkelmanTile>
    <FinkelmanTile title="Chips">
      <SakugaChips defaultValue={["Ink", "Paper"]}>
        <SakugaChipsList>
          <SakugaChipsInput placeholder="Add a tag" />
        </SakugaChipsList>
      </SakugaChips>
    </FinkelmanTile>
  </div>
);
