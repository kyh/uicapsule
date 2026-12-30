import { Button } from "@base-ui/react/button";
import { Toolbar } from "@base-ui/react/toolbar";
import { cva } from "class-variance-authority";
import { cn } from "cn";
import { Plus, X } from "lucide-react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import { formatTime } from "./calendar";
import { InlineEditor } from "./inline-editor";
import { focusField, usePlanner } from "./planner-context";
import { DAY_END, DAY_START, SNAP } from "./planner-state";
import type { PlannerEvent } from "./planner-state";

const HOUR = 48;

const HOURS = Array.from(
  { length: (DAY_END - DAY_START) / 60 + 1 },
  (_, index) => DAY_START + index * 60,
);

const SHORTEST = 30;

const topOf = (minutes: number) => ((minutes - DAY_START) / 60) * HOUR;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const eventVariants = cva(
  "group/event absolute right-5 rounded-r-md border-l-3 text-[13.6px] leading-4 text-(--ink) transition-[background-color,box-shadow,translate] duration-200 ease-out",
  {
    variants: {
      single: { false: "left-[66px]", true: "left-[58px] right-0" },
      tone: {
        quiet:
          "border-(--ink-light) shadow-[0_2px_5px_rgba(186,109,115,0.05)] hover:bg-[color-mix(in_srgb,var(--ink)_4%,transparent)] data-dragging:bg-(--paper)",
        rose: "border-(--accent) bg-[color-mix(in_srgb,var(--blush)_30%,transparent)] shadow-[0_2px_5px_rgba(186,109,115,0.05)] hover:bg-[color-mix(in_srgb,var(--blush)_42%,transparent)] data-dragging:bg-[color-mix(in_srgb,var(--blush)_60%,var(--paper))]",
      },
    },
  },
);

type GestureMode = "move" | "resize";

interface Gesture {
  id: number;
  locked: boolean;
  mode: GestureMode;
  end: number;
  start: number;
  x: number;
  y: number;
}

const applyGesture = (held: Gesture, minutes: number) => {
  if (held.mode === "resize") {
    return { end: clamp(held.end + minutes, held.start + SHORTEST, DAY_END), start: held.start };
  }

  const start = clamp(held.start + minutes, DAY_START, DAY_END - (held.end - held.start));

  return { end: start + held.end - held.start, start };
};

interface EventProps {
  event: PlannerEvent;
  indent: number;
  live: boolean;
  page: string;
}

const EventTime = ({ event }: { event: PlannerEvent }) => (
  <span
    className={cn(
      "mb-0.5 block text-[10.4px] leading-[13px] font-semibold tabular-nums",
      event.quiet === true ? "text-(--ink-medium)" : "text-(--accent-ink)",
    )}
  >
    {formatTime(event.start)} - {formatTime(event.end)}
  </span>
);

const faceClass = (event: PlannerEvent) =>
  cn(
    "flex flex-col items-start px-3",
    event.end - event.start < 60 ? "h-full justify-center" : "pt-2",
  );

const EventFace = ({ event }: { event: PlannerEvent }) => (
  <span className={faceClass(event)}>
    <EventTime event={event} />
    <span className="line-clamp-3">{event.title}</span>
  </span>
);

const heightOf = (event: PlannerEvent) => Math.max(40, topOf(event.end) - topOf(event.start));

const EventBlock = ({ event, indent, live, page }: EventProps) => {
  const { dispatch, scale, single, state } = usePlanner();
  const reduced = useReducedMotion() ?? false;
  const y = useMotionValue(0);
  const gesture = useRef<Gesture | null>(null);
  const moved = useRef(false);
  const [dragging, setDragging] = useState(false);
  const editing = live && state.editing === event.id;
  const box = { height: heightOf(event), marginLeft: indent * 22, top: topOf(event.start) };
  const face = eventVariants({ single, tone: event.quiet === true ? "quiet" : "rose" });

  if (!live) {
    return (
      <div className={face} style={box}>
        <EventFace event={event} />
      </div>
    );
  }

  const start = (mode: GestureMode) => (pointer: PointerEvent<HTMLElement>) => {
    moved.current = false;

    if (pointer.button === 0) {
      gesture.current = {
        end: event.end,
        id: pointer.pointerId,
        locked: false,
        mode,
        start: event.start,
        x: pointer.clientX,
        y: pointer.clientY,
      };

      if (mode === "resize") {
        pointer.currentTarget.setPointerCapture(pointer.pointerId);
      }
    }
  };

  const track = (pointer: PointerEvent<HTMLElement>) => {
    const held = gesture.current;

    if (held?.id !== pointer.pointerId) {
      return;
    }

    const dx = Math.abs(pointer.clientX - held.x);
    const dy = pointer.clientY - held.y;

    if (!held.locked && dx > 6 && dx > Math.abs(dy)) {
      gesture.current = null;

      return;
    }

    if (!held.locked && Math.abs(dy) > 4) {
      held.locked = true;
      moved.current = true;
      pointer.currentTarget.setPointerCapture(pointer.pointerId);
      setDragging(true);
    }

    if (held.locked) {
      const minutes = Math.round((dy / scale / HOUR) * (60 / SNAP)) * SNAP;
      const next = applyGesture(held, minutes);
      const travelled = held.mode === "move" ? topOf(next.start) - topOf(held.start) : dy / scale;

      if (next.start !== event.start || next.end !== event.end) {
        dispatch({ id: event.id, page, type: "move-event", ...next });
      }

      y.set((dy / scale - travelled) * (Math.abs(dy / scale - travelled) > 5 ? 0.25 : 1));
    }
  };

  const drop = () => {
    if (gesture.current?.locked === true) {
      setDragging(false);
      animate(
        y,
        0,
        reduced ? { duration: 0 } : { bounce: 0.25, type: "spring", visualDuration: 0.25 },
      );
    }

    gesture.current = null;
  };

  const nudge = (key: KeyboardEvent<HTMLElement>) => {
    if (key.key === "Delete" || key.key === "Backspace") {
      dispatch({ id: event.id, page, type: "remove-event" });
    }

    if (key.key !== "ArrowUp" && key.key !== "ArrowDown") {
      return;
    }

    key.preventDefault();
    key.stopPropagation();

    const held: Gesture = {
      end: event.end,
      id: 0,
      locked: true,
      mode: key.shiftKey ? "resize" : "move",
      start: event.start,
      x: 0,
      y: 0,
    };

    dispatch({
      id: event.id,
      page,
      type: "move-event",
      ...applyGesture(held, key.key === "ArrowUp" ? -SNAP : SNAP),
    });
  };

  const commit = (title: string, keyboard: boolean) => {
    dispatch(
      title === ""
        ? { id: event.id, page, type: "remove-event" }
        : { id: event.id, page, title, type: "rename-event" },
    );
    dispatch({ refocus: keyboard ? event.id : "", type: "close" });
  };

  return (
    <motion.div
      className={cn(
        face,
        "touch-none hover:translate-x-1 has-focus-visible:z-10 data-dragging:z-20 data-dragging:translate-x-1 data-dragging:shadow-[0_10px_22px_rgba(110,60,64,0.18)]",
      )}
      data-dragging={dragging ? "" : undefined}
      data-slot="planner-event"
      style={{ ...box, y }}
    >
      {editing ? (
        <div className={faceClass(event)}>
          <EventTime event={event} />
          <InlineEditor
            className="leading-4"
            label="Entry title"
            placeholder="Write an entry"
            text={event.title}
            onCommit={commit}
          />
        </div>
      ) : (
        <Button
          ref={state.refocus === event.id ? focusField : undefined}
          aria-keyshortcuts="ArrowUp ArrowDown Shift+ArrowUp Shift+ArrowDown Delete"
          className="flex size-full cursor-grab flex-col items-stretch justify-start touch-none overflow-hidden rounded-r-md text-left outline-0 outline-offset-1 outline-(--accent) focus-visible:outline-2 active:cursor-grabbing"
          onClick={() => {
            if (!moved.current) {
              dispatch({ id: event.id, type: "edit" });
            }
          }}
          onKeyDown={nudge}
          onPointerCancel={drop}
          onPointerDown={start("move")}
          onPointerMove={track}
          onPointerUp={drop}
        >
          <EventFace event={event} />
        </Button>
      )}
      <Button
        aria-label={`Remove ${event.title || "entry"}`}
        className="absolute right-1 top-1 grid size-6 cursor-pointer place-items-center rounded-full text-(--accent-ink) opacity-0 outline-0 outline-(--accent) transition-opacity group-hover/event:opacity-100 group-has-focus-visible/event:opacity-100 focus-visible:outline-2 pointer-coarse:hidden"
        onClick={() => {
          dispatch({ id: event.id, page, type: "remove-event" });
        }}
      >
        <X className="size-3" />
      </Button>
      <div
        aria-hidden
        data-still
        className="absolute inset-x-0 -bottom-1 h-2.5 cursor-ns-resize touch-none after:absolute after:inset-x-0 after:top-1 after:mx-auto after:h-0.5 after:w-6 after:rounded-full after:bg-(--accent) after:opacity-0 after:transition-opacity hover:after:opacity-60"
        onPointerCancel={drop}
        onPointerDown={start("resize")}
        onPointerMove={track}
        onPointerUp={drop}
      />
    </motion.div>
  );
};

const indentOf = (event: PlannerEvent, events: PlannerEvent[]) =>
  events.filter(
    (other) =>
      other.id !== event.id &&
      other.start < event.end &&
      event.start < other.end &&
      (other.start < event.start || (other.start === event.start && other.id < event.id)),
  ).length;

interface ScheduleProps {
  events: PlannerEvent[];
  live: boolean;
  page: string;
}

export const Schedule = ({ events, live, page }: ScheduleProps) => {
  const { dispatch, now, today } = usePlanner();

  return (
    <div
      data-slot="planner-schedule"
      className="relative mt-6"
      style={{ height: HOURS.length * HOUR }}
    >
      <div aria-hidden>
        {HOURS.map((minutes) => (
          <div key={minutes} className="flex h-12">
            <span className="w-[50px] -translate-y-2 pr-4 text-right text-xs leading-[14px] text-(--ink-light)">
              {formatTime(minutes)}
            </span>
            <span className="flex-1 border-t border-(--ink-faint)" />
          </div>
        ))}
      </div>
      {live ? (
        <Toolbar.Root
          aria-label="Add an entry"
          className="absolute inset-x-0 top-0"
          orientation="vertical"
        >
          {HOURS.slice(0, -1).map((minutes) => (
            <Toolbar.Button
              key={minutes}
              aria-label={`Add an entry at ${formatTime(minutes)}`}
              className="group/hour block h-12 w-full cursor-copy pl-[50px] outline-0"
              onClick={(event) => {
                const half = event.detail > 0 && event.nativeEvent.offsetY > HOUR / 2;

                dispatch({ page, start: minutes + (half ? 30 : 0), type: "add-event" });
              }}
            >
              <span className="relative block h-full rounded-sm outline-0 -outline-offset-2 outline-(--accent) group-focus-visible/hour:outline-2">
                <Plus className="absolute right-0 top-1.5 size-3.5 text-(--accent) opacity-0 transition-opacity duration-150 group-hover/hour:opacity-70" />
              </span>
            </Toolbar.Button>
          ))}
        </Toolbar.Root>
      ) : null}
      {events.map((event) => (
        <EventBlock
          key={event.id}
          event={event}
          indent={indentOf(event, events)}
          live={live}
          page={page}
        />
      ))}
      {page === today && now >= DAY_START && now <= DAY_END ? (
        <span
          aria-hidden
          className="pointer-events-none absolute left-[45px] right-0 z-10 h-px bg-(--accent) before:absolute before:-left-1 before:-top-1 before:size-[9px] before:rounded-full before:bg-(--accent)"
          style={{ top: topOf(now) }}
        />
      ) : null}
    </div>
  );
};
