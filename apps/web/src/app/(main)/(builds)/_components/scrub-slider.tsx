"use client";

import { useEffect, useId, useLayoutEffect, useReducer, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { createPortal } from "react-dom";
import { BareInput } from "@repo/ui/components/input";
import { SliderPrimitive as Slider, SliderThumb } from "@repo/ui/components/slider";
import { cn } from "cn";

import {
  clickedNumber,
  draggedNumber,
  formatNumber,
  handleCrowdsText,
  hashmarkRatios,
  keyedNumber,
  numberRatio,
  numberStep,
  parseNumberInput,
  rubberStretch,
  snapNumber,
} from "./control-format.ts";
import type { NumberControl } from "./control-format.ts";
import { PROP_ROW, ROW_LABEL } from "#/components/control-row.ts";

const CLICK_SLOP = 3;

const ACTIVE_FILL =
  "group-hover:bg-foreground/15 group-has-focus-visible:bg-foreground/15 group-data-dragging:bg-foreground/15";

const ACTIVE_TEXT =
  "group-hover:text-foreground group-has-focus-visible:text-foreground group-data-dragging:text-foreground";

const HANDLE_CLEAR =
  "group-hover:opacity-50 group-has-focus-visible:opacity-100 group-data-dragging:opacity-100";

const HANDLE_CROWDED =
  "scale-y-75 group-hover:opacity-15 group-has-focus-visible:opacity-15 group-data-dragging:opacity-15";

interface Gesture {
  readonly pointerId: number;
  readonly rect: DOMRect;
  readonly startValue: number;
  readonly startX: number;
  readonly startY: number;
  dragging: boolean;
}

interface TrackLayout {
  readonly labelEnd: number;
  readonly valueStart: number;
  readonly width: number;
}

const sameLayout = (a: TrackLayout | null, b: TrackLayout) =>
  a !== null && a.labelEnd === b.labelEnd && a.valueStart === b.valueStart && a.width === b.width;

const ratioAt = (clientX: number, rect: DOMRect) =>
  rect.width > 0 ? (clientX - rect.left) / rect.width : 0;

const overshootAt = (clientX: number, rect: DOMRect) => {
  if (clientX < rect.left) {
    return clientX - rect.left;
  }

  return clientX > rect.right ? clientX - rect.right : 0;
};

type ScrubMode =
  | { readonly kind: "idle" }
  | { readonly kind: "dragging"; readonly stretch: number }
  | { readonly kind: "editing"; readonly draft: string };

type ScrubEvent =
  | { readonly type: "drag"; readonly stretch: number }
  | { readonly type: "edit"; readonly draft: string }
  | { readonly type: "settle" };

const IDLE = { kind: "idle" } satisfies ScrubMode;

const reduceScrub = (mode: ScrubMode, event: ScrubEvent) => {
  switch (event.type) {
    case "drag": {
      return mode.kind === "editing"
        ? mode
        : ({ kind: "dragging", stretch: event.stretch } satisfies ScrubMode);
    }

    case "edit": {
      return mode.kind === "dragging"
        ? mode
        : ({ draft: event.draft, kind: "editing" } satisfies ScrubMode);
    }

    case "settle": {
      return IDLE;
    }

    default: {
      return mode;
    }
  }
};

interface ScrubSliderProps {
  control: NumberControl;
  label: string;
  value: number;
  onChange: (value: number) => void;
}

/**
 * A number control as a labelled row whose control is one scrubbable track: the value sits inside
 * it, a fill grows from the left, and dragging anywhere on the track sets the value under the
 * pointer. A click
 * without a drag snaps to the nearest step or round tenth; Escape mid-drag puts the value back.
 * Clicking the value, or Enter, edits it as text. A visually hidden range input carries focus,
 * keys and the accessible value. Mid-drag a page-wide shield covers the preview, whose iframe
 * would otherwise swallow the pointer as it crosses.
 */
export const ScrubSlider = ({ control, label, value, onChange }: ScrubSliderProps) => {
  const labelId = useId();
  const rowRef = useRef<HTMLDivElement>(null);
  const rangeRef = useRef<HTMLInputElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);
  const draftRef = useRef<HTMLInputElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const editCancelled = useRef(false);
  const [mode, dispatch] = useReducer(reduceScrub, IDLE);
  const [layout, setLayout] = useState<TrackLayout | null>(null);

  const ratio = numberRatio(value, control);
  const text = formatNumber(value, control);
  const dragging = mode.kind === "dragging";
  const editing = mode.kind === "editing";
  const stretch = mode.kind === "dragging" ? mode.stretch : 0;
  const crowded = layout !== null && handleCrowdsText(ratio, layout);

  useLayoutEffect(() => {
    const nodes = [rowRef.current, valueRef.current, labelRef.current];

    const measure = () => {
      const [row, valueNode, labelNode] = nodes;

      if (!row || !valueNode || !labelNode) {
        return;
      }

      const next = {
        labelEnd: labelNode.offsetLeft + labelNode.offsetWidth,
        valueStart: valueNode.offsetLeft,
        width: row.offsetWidth,
      } satisfies TrackLayout;

      setLayout((current) => (sameLayout(current, next) ? current : next));
    };

    const observer = new ResizeObserver(measure);

    for (const node of nodes) {
      if (node) {
        observer.observe(node);
      }
    }

    measure();

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (editing) {
      draftRef.current?.focus();
      draftRef.current?.select();
    }
  }, [editing]);

  const change = (next: number) => {
    if (next !== value) {
      onChange(next);
    }
  };

  const endGesture = (cancelled: boolean) => {
    const active = gesture.current;
    const row = rowRef.current;

    if (active === null) {
      return;
    }

    gesture.current = null;

    if (row?.hasPointerCapture(active.pointerId) === true) {
      row.releasePointerCapture(active.pointerId);
    }

    if (cancelled && active.dragging) {
      onChange(active.startValue);
    }

    if (active.dragging) {
      dispatch({ type: "settle" });
    }
  };

  const startEditing = () => {
    editCancelled.current = false;
    dispatch({ draft: text, type: "edit" });
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || editing || gesture.current !== null) {
      return;
    }

    event.preventDefault();
    rangeRef.current?.focus({ focusVisible: false, preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      dragging: false,
      pointerId: event.pointerId,
      rect: event.currentTarget.getBoundingClientRect(),
      startValue: value,
      startX: event.clientX,
      startY: event.clientY,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const active = gesture.current;

    if (active === null || active.pointerId !== event.pointerId) {
      return;
    }

    if (!active.dragging) {
      if (Math.hypot(event.clientX - active.startX, event.clientY - active.startY) <= CLICK_SLOP) {
        return;
      }

      active.dragging = true;
    }

    dispatch({ stretch: rubberStretch(overshootAt(event.clientX, active.rect)), type: "drag" });
    change(draggedNumber(ratioAt(event.clientX, active.rect), control));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const active = gesture.current;

    if (active === null || active.pointerId !== event.pointerId) {
      return;
    }

    if (!active.dragging) {
      change(clickedNumber(ratioAt(event.clientX, active.rect), control));
    }

    endGesture(false);
  };

  const onRangeKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.altKey || event.metaKey || event.ctrlKey) {
      return;
    }

    if (event.key === "Escape" && gesture.current !== null) {
      event.preventDefault();
      endGesture(true);

      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      startEditing();

      return;
    }

    const next = keyedNumber(event.key, event.shiftKey, value, control);

    if (next === null) {
      return;
    }

    event.preventDefault();

    if (!event.currentTarget.matches(":focus-visible")) {
      event.currentTarget.blur();
      event.currentTarget.focus({ focusVisible: true, preventScroll: true });
    }

    change(next);
  };

  const commitDraft = () => {
    const parsed =
      mode.kind !== "editing" || editCancelled.current
        ? null
        : parseNumberInput(mode.draft, control);

    if (parsed !== null) {
      change(parsed);
    }

    dispatch({ type: "settle" });
  };

  const onDraftKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" && event.key !== "Escape") {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    editCancelled.current = event.key === "Escape";
    rangeRef.current?.focus({ preventScroll: true });
  };

  return (
    <Slider.Root
      min={control.min}
      max={control.max}
      step={numberStep(control)}
      value={value}
      onValueChange={(next) => {
        change(snapNumber(next, control));
      }}
      ref={rowRef}
      data-dragging={dragging || undefined}
      className={cn(PROP_ROW, "group relative cursor-pointer touch-none select-none")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        endGesture(true);
      }}
      onLostPointerCapture={() => {
        endGesture(true);
      }}
    >
      <Slider.Control className="pointer-events-none absolute inset-0">
        <SliderThumb
          inputRef={rangeRef}
          tabIndex={editing ? -1 : 0}
          aria-labelledby={labelId}
          aria-valuetext={text}
          variant="hidden"
          onKeyDown={onRangeKeyDown}
        />
      </Slider.Control>
      <div
        aria-hidden
        className={cn(
          "group-has-focus-visible:ring-ring/50 absolute inset-y-0 overflow-hidden group-has-focus-visible:ring-2 group-has-focus-visible:ring-inset",
          !dragging && "transition-[left,right] duration-300 ease-out-quint",
        )}
        style={{ left: Math.min(0, stretch), right: -Math.max(0, stretch) }}
      >
        {hashmarkRatios(control).map((mark) => (
          <span
            key={mark}
            className="group-hover:bg-foreground/15 group-has-focus-visible:bg-foreground/15 group-data-dragging:bg-foreground/15 absolute top-1/2 h-2 w-px -translate-1/2 rounded-full bg-transparent transition-colors duration-200"
            style={{ left: `${mark * 100}%` }}
          />
        ))}
        <div
          className={cn(
            "bg-foreground/11 absolute inset-y-0 left-0",
            ACTIVE_FILL,
            dragging
              ? "transition-colors duration-150"
              : "transition-[width,background-color] duration-200 ease-out-quint",
          )}
          style={{ width: `${ratio * 100}%` }}
        />
        <div
          className={cn(
            "bg-foreground group-has-focus-visible:bg-primary group-data-dragging:bg-primary absolute top-1/2 h-5 w-0.75 -translate-y-1/2 scale-x-25 rounded-full opacity-0",
            "group-hover:scale-x-100 group-has-focus-visible:scale-x-100 group-data-dragging:scale-x-100",
            crowded ? HANDLE_CROWDED : HANDLE_CLEAR,
            dragging
              ? "transition-[background-color,opacity,scale] duration-150 ease-out-quint"
              : "transition-[left,background-color,opacity,scale] duration-200 ease-out-quint",
          )}
          style={{ left: `max(5px, calc(${ratio * 100}% - 9px))` }}
        />
      </div>
      <span
        ref={labelRef}
        id={labelId}
        title={label}
        className={cn(ROW_LABEL, "relative transition-colors duration-150", ACTIVE_TEXT)}
      >
        {label}
      </span>
      <span
        ref={valueRef}
        aria-hidden
        className={cn(
          "hover:bg-foreground/10 relative -mr-1.25 min-w-[5ch] shrink-0 cursor-text rounded-sm px-1.25 py-1 text-right text-xs leading-4.5 transition-colors duration-150",
          ACTIVE_TEXT,
          editing && "invisible min-w-[9ch]",
        )}
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
        onClick={startEditing}
      >
        {text}
      </span>
      {dragging &&
        createPortal(
          // oxlint-disable-next-line outtrue/no-rebuilt-primitives -- empty and only there during a drag, to hold the resize cursor over the whole page: not a dialog
          <div className="fixed inset-0 z-50 cursor-ew-resize" />,
          document.body,
        )}
      {mode.kind === "editing" && (
        <BareInput
          ref={draftRef}
          type="text"
          inputMode="decimal"
          aria-label={`${label} value`}
          value={mode.draft}
          autoComplete="off"
          spellCheck={false}
          className="absolute right-1.25 w-[9ch]"
          variant="value"
          onChange={(event) => {
            dispatch({ draft: event.currentTarget.value, type: "edit" });
          }}
          onKeyDown={onDraftKeyDown}
          onBlur={commitDraft}
          onPointerDown={(event) => {
            event.stopPropagation();
          }}
        />
      )}
    </Slider.Root>
  );
};
