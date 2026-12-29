"use client";

import { AngleField } from "./angle-field.tsx";

import { useState } from "react";
import type { PointerEvent } from "react";
import { Dice5Icon, Link2Icon, Unlink2Icon } from "lucide-react";
import { Toggle } from "@repo/ui/components/toggle";
import { Button, ButtonPrimitive } from "@repo/ui/components/button";
import { cn } from "cn";
import { ANCHORS } from "#/lib/preview-controls.ts";
import type { ControlValue } from "#/lib/preview-controls.ts";
import { nextAnchor } from "./control-format.ts";
import type { ControlEntry } from "./control-format.ts";
import { PROP_ROW, ROW_LABEL } from "./control-row.ts";
import { ImageField } from "./image-field.tsx";
import { PadField } from "./pad-field.tsx";
import { MotionField } from "./motion-fields.tsx";
import { CurveField, GradientField } from "./visual-fields.tsx";
import { MonitorField, ProgressField, RangeField } from "./track-fields.tsx";
import { NumericInput } from "./numeric-input.tsx";

type ValueEntry = Exclude<
  ControlEntry,
  { type: "number" | "boolean" | "color" | "select" | "text" }
>;

interface Props {
  entry: ValueEntry;
  onChange: (value: ControlValue) => void;
}

const cell = (n: number) => Math.min(2, Math.max(0, Math.floor(n * 3)));

const AnchorField = ({
  entry: { control, value, label },
  onChange,
}: {
  entry: Extract<ValueEntry, { type: "anchor" }>;
  onChange: Props["onChange"];
}) => {
  const choose = (event: PointerEvent<HTMLFieldSetElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();

    const position =
      ANCHORS[
        cell((event.clientY - rect.top) / rect.height) * 3 +
          cell((event.clientX - rect.left) / rect.width)
      ];

    if (position && (!control.options || control.options.includes(position))) {
      onChange(position);
    }
  };

  return (
    <div className={cn(PROP_ROW, "gap-1 pr-1")}>
      <span className={ROW_LABEL} title={label}>
        {label}
      </span>

      <fieldset
        aria-label={label}
        className="grid size-9 shrink-0 touch-none grid-cols-3 grid-rows-3"
        onPointerDown={(event) => {
          if (event.button === 0) {
            event.currentTarget.setPointerCapture(event.pointerId);
            choose(event);
          }
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            choose(event);
          }
        }}
      >
        {ANCHORS.map((position) => (
          <ButtonPrimitive
            key={position}
            type="button"
            disabled={control.options !== undefined && !control.options.includes(position)}
            aria-label={position}
            title={position}
            aria-pressed={position === value}
            tabIndex={position === value ? 0 : -1}
            onKeyDown={(event) => {
              const target = nextAnchor(position, event.key, control.options);

              if (target) {
                event.preventDefault();
                onChange(target);
                event.currentTarget.parentElement
                  ?.querySelector<HTMLButtonElement>(`button[aria-label="${target}"]`)
                  ?.focus();
              }
            }}
            onClick={() => {
              onChange(position);
            }}
            className="grid cursor-pointer place-items-center rounded-sm outline-offset-0 before:size-[5px] before:rounded-[2px] before:bg-foreground/35 enabled:hover:before:bg-foreground/75 disabled:cursor-default disabled:opacity-20 aria-pressed:before:size-2 aria-pressed:before:bg-foreground"
          />
        ))}
      </fieldset>
    </div>
  );
};

const VectorField = ({
  entry: { control, label, value },
  onChange,
}: {
  entry: Extract<ValueEntry, { type: "vector" }>;
  onChange: Props["onChange"];
}) => {
  const [linked, setLinked] = useState(control.linked ?? false);

  return (
    <div
      className={cn(PROP_ROW, "flex-wrap gap-1 py-1.5 pr-1.5", value.length > 2 ? "h-auto" : "h-9")}
    >
      <span className={cn(ROW_LABEL, "mr-auto", value.length > 2 && "w-full")}>{label}</span>
      <div className={cn("flex min-w-0 gap-1", value.length > 2 ? "w-full" : "max-w-[75%]")}>
        {value.map((v, index) => {
          const axis = control.labels?.[index] ?? "XYZW".charAt(index);

          return (
            <label
              key={axis}
              className="bg-foreground/5 flex min-w-0 flex-1 items-center rounded-md pl-1 text-[10px]"
            >
              {axis}
              <NumericInput
                label={`${label} ${axis}`}
                min={control.min}
                max={control.max}
                step={control.step}
                value={v}
                onChange={(next) => {
                  const ratio = v === 0 ? 1 : next / v;
                  onChange(
                    value.map((n, i) => {
                      if (i === index) {
                        return next;
                      }

                      if (!linked || v === 0) {
                        return n;
                      }

                      return Math.min(
                        control.max,
                        Math.max(control.min, Number((n * ratio).toFixed(5))),
                      );
                    }),
                  );
                }}
              />
            </label>
          );
        })}
        {control.linked !== undefined && (
          <Toggle
            variant="ghost"
            size="icon-xs"
            className="-order-1"
            aria-label={`Link ${label}`}
            pressed={linked}
            onPressedChange={setLinked}
          >
            {linked ? <Link2Icon /> : <Unlink2Icon />}
          </Toggle>
        )}
      </div>
    </div>
  );
};

export const ValueField = ({ entry, onChange }: Props) => {
  const { label } = entry;

  switch (entry.type) {
    case "action": {
      return (
        <ButtonPrimitive
          type="button"
          className={cn(
            PROP_ROW,
            "w-full cursor-pointer justify-center transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset active:bg-foreground/10",
          )}
          onClick={() => {
            onChange(entry.value + 1);
          }}
        >
          {label}
        </ButtonPrimitive>
      );
    }

    case "image": {
      return <ImageField {...entry} onChange={onChange} />;
    }

    case "pad": {
      return <PadField {...entry} onChange={onChange} />;
    }

    case "spring":
    case "easing": {
      return <MotionField {...entry} onChange={onChange} />;
    }

    case "anchor": {
      return <AnchorField entry={entry} onChange={onChange} />;
    }

    case "angle": {
      return <AngleField {...entry} onChange={onChange} />;
    }

    case "range": {
      return <RangeField {...entry} onChange={onChange} />;
    }

    case "progress": {
      return <ProgressField {...entry} onChange={onChange} />;
    }

    case "monitor": {
      return <MonitorField {...entry} />;
    }

    case "vector": {
      return <VectorField entry={entry} onChange={onChange} />;
    }

    case "path": {
      return <CurveField {...entry} onChange={onChange} />;
    }

    case "gradient": {
      return <GradientField {...entry} onChange={onChange} />;
    }

    case "seed":
    case "stepper": {
      const { control, value } = entry;
      const { min, max } = control;
      const step = control.type === "stepper" ? (control.step ?? 1) : 1;

      return (
        <div className={cn(PROP_ROW, "gap-0.5 pr-1")}>
          <span className={cn(ROW_LABEL, "mr-auto")} title={label}>
            {label}
          </span>
          <NumericInput
            stepper={entry.type === "stepper"}
            label={label}
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={onChange}
          />
          {entry.type === "seed" ? (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Roll ${label}`}
              disabled={min === max}
              onClick={() => {
                const roll = min + Math.floor(Math.random() * (max - min));
                onChange(roll >= value ? roll + 1 : roll);
              }}
            >
              <Dice5Icon />
            </Button>
          ) : null}
        </div>
      );
    }

    default: {
      return entry satisfies never;
    }
  }
};
