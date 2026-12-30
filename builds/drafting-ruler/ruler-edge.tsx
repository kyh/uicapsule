import { useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { Slider } from "@base-ui/react/slider";
import { cn } from "cn";

import { grabPointer, holdsPointer, RING } from "./pointer-grab";
import type { RulerBody, RulerEdge, RulerSnap, SheetPoint } from "./ruler-geometry";
import { INCH, lengthText, reachOf, stepOf } from "./ruler-geometry";
import type { Ruler } from "./use-ruler";

const NAMES = { cm: "Pencil on the centimetre edge", in: "Pencil on the inch edge" } as const;

/** One edge of the ruler: drag along it to draw, or work the pencil from the keyboard. */
export const RulerEdgeSlider = ({
  body,
  describedBy,
  edge,
  locate,
  ruler,
  snap,
}: {
  body: RulerBody;
  describedBy: string;
  edge: RulerEdge;
  locate: (event: PointerEvent) => SheetPoint;
  ruler: Ruler;
  snap: RulerSnap;
}) => {
  const [reading, setReading] = useState(0);
  const { grip, hold, pencil, pencilState, tip, touring } = ruler;
  const step = stepOf(edge, snap);
  const steps = Math.round(reachOf(edge, body) / step);
  const at = Math.min(reading, steps);
  const drawing = pencilState?.drawing === true;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();

      if (drawing) {
        pencil.commit(edge);
      } else {
        tip.set(at * step);
        pencil.down(edge);
      }
    } else if (event.key === "Escape" && drawing) {
      event.stopPropagation();
      pencil.cancel(edge);
    } else if (event.key === "Backspace") {
      event.preventDefault();
      ruler.undo();
    }
  };

  return (
    <div
      data-slot="drafting-ruler-edge"
      data-edge={edge}
      onPointerDown={(event) => {
        if (grabPointer(event)) {
          hold(true);
          pencil.hover(edge, ruler.alongAt(locate(event)));
          pencil.down(edge);
          event.preventDefault();
          event.currentTarget
            .querySelector("input")
            ?.focus({ focusVisible: false, preventScroll: true });
        }
      }}
      onPointerMove={(event) => {
        const free = event.pointerType === "mouse" && grip === "none" && !touring;

        if (holdsPointer(event) || free) {
          pencil.hover(edge, ruler.alongAt(locate(event)));
        }
      }}
      onPointerLeave={(event) => {
        if (!holdsPointer(event) && grip === "none" && !touring) {
          pencil.leave();
        }
      }}
      onLostPointerCapture={(event) => {
        hold(false);
        pencil.commit(edge);
        setReading(Math.round(tip.get() / step));

        if (event.pointerType !== "mouse") {
          pencil.leave();
        }
      }}
      className={cn(
        "absolute inset-x-0 h-[calc(var(--cm)*1.22)] cursor-crosshair touch-none rounded-[4px]",
        RING,
        "outline-offset-0",
        edge === "cm" ? "top-[calc(var(--cm)*-0.55)]" : "bottom-[calc(var(--cm)*-0.55)]",
      )}
    >
      <Slider.Root
        min={0}
        max={steps}
        step={1}
        largeStep={Math.max(1, Math.round((edge === "cm" ? 1 : INCH) / step))}
        value={at}
        onValueChange={(next) => {
          hold(true);
          setReading(next);
          pencil.hover(edge, next * step);
        }}
        className="pointer-events-none absolute inset-0"
      >
        <Slider.Track className="absolute inset-0">
          <Slider.Thumb
            aria-label={NAMES[edge]}
            aria-describedby={describedBy}
            aria-valuetext={`${lengthText(at * step, edge)}${drawing ? ", drawing" : ""}`}
            onKeyDown={onKeyDown}
            onFocus={(event) => {
              if (event.currentTarget.matches(":focus-visible")) {
                ruler.wake();
                hold(true);
                pencil.hover(edge, at * step);
              }
            }}
            onBlur={() => {
              hold(false);
              pencil.leave();
            }}
          />
        </Slider.Track>
      </Slider.Root>
    </div>
  );
};
