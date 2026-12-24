"use client";

import { Popover, PopoverTrigger, PopoverContent } from "@repo/ui/components/popover";
import { ColorPicker, PICKER } from "./color-picker.tsx";

import { createContext, memo, use, useId, useState } from "react";
import { ChevronDownIcon, RotateCcwIcon } from "lucide-react";
import { InputPrimitive } from "@repo/ui/components/input";
import { Button } from "@repo/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@repo/ui/components/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { cn } from "cn";

import type { ControlValue, PreviewControls } from "#/lib/preview-controls.ts";
import {
  atDefaults,
  controlEntries,
  fitsSegmented,
  groupEntries,
  parseHexInput,
  selectOptions,
} from "./control-format.ts";
import type { ControlEntry, ControlGroup } from "./control-format.ts";
import { PANEL_BOUNDS } from "./panel-layout-state.ts";
import { FIELD_SURFACE, PROP_ROW, ROW_INPUT, ROW_LABEL, ROW_GROUP } from "./control-row.ts";
import { ValueField } from "./value-field.tsx";
import { ScrubSlider } from "./scrub-slider.tsx";
import { SegmentedControl } from "./segmented-control.tsx";

const PANEL_PADDING_X = 12;
const ROW_GAP = 12;
const ROW_INSET = 10;
const SEGMENT_INSET = 4;
const CONTROL_SHARE = 3 / 5;

const NARROWEST_CONTROL = Math.floor(
  (PANEL_BOUNDS.props.min - 2 * PANEL_PADDING_X - ROW_INSET - ROW_GAP - SEGMENT_INSET) *
    CONTROL_SHARE,
);

const BOOLEAN_OPTIONS = [
  { label: "Off", value: "off" },
  { label: "On", value: "on" },
] as const;

type FieldProps<Type extends ControlEntry["type"]> = Extract<ControlEntry, { type: Type }> & {
  onChange: (value: ControlValue) => void;
};

const SegmentedRow = ({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { readonly label: string; readonly value: string }[];
  value: string;
  onChange: (value: string) => void;
}) => {
  const labelId = useId();

  return (
    <div className={PROP_ROW}>
      <span id={labelId} className={ROW_LABEL} title={label}>
        {label}
      </span>
      <SegmentedControl labelId={labelId} options={options} value={value} onChange={onChange} />
    </div>
  );
};

const BooleanField = ({ label, value, onChange }: FieldProps<"boolean">) => (
  <SegmentedRow
    label={label}
    options={BOOLEAN_OPTIONS}
    value={value ? "on" : "off"}
    onChange={(next) => {
      onChange(next === "on");
    }}
  />
);

const SelectField = ({ control, label, value, onChange }: FieldProps<"select">) => {
  const labelId = useId();
  const options = selectOptions(control);

  if (fitsSegmented(options, NARROWEST_CONTROL)) {
    return <SegmentedRow label={label} options={options} value={value} onChange={onChange} />;
  }

  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => {
        if (next !== null) {
          onChange(next);
        }
      }}
    >
      <SelectTrigger
        aria-labelledby={labelId}
        className={cn(
          PROP_ROW,
          "hover:bg-foreground/5 data-popup-open:bg-foreground/10 dark:hover:bg-foreground/5 w-full gap-2 rounded-none border-0 bg-transparent py-0 shadow-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset dark:bg-transparent [&>svg]:transition-transform [&>svg]:duration-200 data-popup-open:[&>svg]:rotate-180",
        )}
      >
        <span id={labelId} className="max-w-[48%] truncate" title={label}>
          {label}
        </span>
        <SelectValue className="min-w-0 justify-end overflow-hidden text-right">
          {(selected) => (
            <span className="truncate">
              {options.find((option) => option.value === selected)?.label}
            </span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="rounded-xl p-1">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="text-foreground/70 focus:bg-muted focus:text-foreground data-selected:bg-muted data-selected:text-foreground min-h-8 rounded-md py-1.5 pr-8 pl-2 text-[13px] transition-colors duration-150"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

const ColorField = ({ label, value, onChange }: FieldProps<"color">) => {
  const inputId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && parseHexInput(draft) === null;

  const commit = () => {
    const parsed = draft === null ? null : parseHexInput(draft);

    if (parsed !== null) {
      onChange(parsed);
    }

    setDraft(null);
  };

  return (
    <div className={cn(FIELD_SURFACE, "gap-2 pr-2")}>
      <label htmlFor={inputId} className={ROW_LABEL} title={label}>
        {label}
      </label>
      <InputPrimitive
        id={inputId}
        value={draft ?? value}
        aria-invalid={invalid}
        autoComplete="off"
        spellCheck={false}
        maxLength={7}
        className={cn(
          ROW_INPUT,
          "aria-invalid:text-destructive min-w-[8ch] text-xs uppercase tabular-nums",
        )}
        onChange={(event) => {
          setDraft(event.currentTarget.value);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            commit();
          }

          if (event.key === "Escape") {
            setDraft(null);
          }
        }}
      />
      <Popover>
        <PopoverTrigger
          aria-label={`${label} picker`}
          className="size-5 shrink-0 cursor-pointer rounded-[5px] border border-foreground/10 transition-transform hover:scale-105"
          style={{ backgroundColor: value }}
        />
        <PopoverContent aria-label={label} align="end" className={PICKER}>
          <div className={ROW_GROUP}>
            <ColorPicker label={label} value={value} onChange={onChange} />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};

const TextField = ({ control, label, value, onChange }: FieldProps<"text">) => {
  const inputId = useId();

  return (
    <div className={FIELD_SURFACE}>
      <label htmlFor={inputId} className={ROW_LABEL} title={label}>
        {label}
      </label>
      <InputPrimitive
        id={inputId}
        value={value}
        placeholder={control.placeholder}
        autoComplete="off"
        className={cn(ROW_INPUT, "min-w-[45%]")}
        onChange={(event) => {
          onChange(event.currentTarget.value);
        }}
      />
    </div>
  );
};

const ResetGeneration = createContext(0);

interface ControlFieldProps {
  entry: ControlEntry;
  onChange: (name: string, value: ControlValue) => void;
}

const ControlFieldBase = ({ entry, onChange: onNamedChange }: ControlFieldProps) => {
  const onChange = (value: ControlValue) => {
    onNamedChange(entry.name, value);
  };

  if (entry.type === "number") {
    return <ScrubSlider {...entry} onChange={onChange} />;
  }

  if (entry.type === "boolean") {
    return <BooleanField {...entry} onChange={onChange} />;
  }

  if (entry.type === "select") {
    return <SelectField {...entry} onChange={onChange} />;
  }

  if (entry.type === "color") {
    return <ColorField {...entry} onChange={onChange} />;
  }

  if (entry.type === "text") {
    return <TextField {...entry} onChange={onChange} />;
  }

  return <ValueField key={use(ResetGeneration)} entry={entry} onChange={onChange} />;
};

const sameField = (previous: ControlFieldProps, next: ControlFieldProps) =>
  previous.onChange === next.onChange &&
  previous.entry.control === next.entry.control &&
  previous.entry.value === next.entry.value;

const ControlField = memo(ControlFieldBase, sameField);

const ControlRows = ({
  entries,
  onChange,
}: {
  entries: readonly ControlEntry[];
  onChange: (name: string, value: ControlValue) => void;
}) => entries.map((entry) => <ControlField key={entry.name} entry={entry} onChange={onChange} />);

const Folder = ({
  group: { entries, name },
  depth,
  onChange,
}: {
  group: ControlGroup;
  depth: number;
  onChange: (name: string, value: ControlValue) => void;
}) =>
  name === null ? (
    <div className={ROW_GROUP}>
      <ControlRows entries={entries} onChange={onChange} />
    </div>
  ) : (
    <Collapsible defaultOpen className="flex flex-col">
      <CollapsibleTrigger className="group/trigger text-foreground/70 hover:text-foreground focus-visible:ring-ring/50 flex h-8 items-center justify-between rounded-md pl-0.5 pr-1 text-[13px] font-[550] tracking-[-0.01em] outline-none focus-visible:ring-2">
        {name}
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "text-muted-foreground group-hover/trigger:text-foreground size-3.5 -rotate-90 transition-[rotate,color] duration-300 ease-out-quint group-data-panel-open/trigger:rotate-180",
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent
        className={cn(
          "h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-300 data-ending-style:h-0 data-starting-style:h-0 ease-out-quint",
        )}
      >
        <div
          className={cn("flex flex-col gap-1", depth > 0 && "border-foreground/10 border-l pl-2")}
        >
          {groupEntries(entries, depth + 1).map((group, index) => (
            <Folder key={group.name ?? index} group={group} depth={depth + 1} onChange={onChange} />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );

interface PropControlsProps {
  controls: PreviewControls;
  values: Readonly<Record<string, ControlValue>>;
  onChange: (name: string, value: ControlValue) => void;
  onReset: () => void;
}

/**
 * Consecutive controls sharing a group form a connected stack. Named stacks collapse.
 * Reset stays focusable at defaults so keyboard focus remains in the panel.
 */
export const PropControls = ({ controls, values, onChange, onReset }: PropControlsProps) => {
  const [generation, setGeneration] = useState(0);
  const entries = controlEntries(controls, values);

  return (
    <ResetGeneration value={generation}>
      <div className="flex flex-col gap-[5px] p-3 tabular-nums">
        {groupEntries(entries).map((group) => (
          <Folder depth={0} key={group.name ?? ""} group={group} onChange={onChange} />
        ))}
        <div className="flex px-2 pt-1">
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:bg-foreground/8 hover:text-foreground active:bg-foreground/10 data-disabled:text-foreground/30 focus-visible:ring-ring/50 -ml-2 h-7 gap-1.5 rounded-md px-2 text-[12px] font-medium transition-colors duration-150 focus-visible:ring-2 active:not-aria-[haspopup]:scale-100 data-disabled:pointer-events-none [&_svg:not([class*='size-'])]:size-3"
            disabled={atDefaults(entries)}
            focusableWhenDisabled
            onClick={() => {
              setGeneration((v) => v + 1);
              onReset();
            }}
          >
            <RotateCcwIcon aria-hidden />
            Reset
          </Button>
        </div>
      </div>
    </ResetGeneration>
  );
};
