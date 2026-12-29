"use client";

import { useEffect, useImperativeHandle, useReducer, useRef } from "react";
import type { ComponentProps, Ref, RefObject } from "react";
import { Slider } from "@base-ui/react/slider";
import { cn } from "cn";
import { useReducedMotion } from "motion/react";

import { PAIRS, createHelix, isBase, pairLabel } from "./helix";
import type { Helix, HelixOptions, PairReading } from "./helix";

export interface LetterHelixActions {
  kick: (speed: number) => void;
  scrollBy: (pixels: number) => void;
  write: (motif: string) => void;
}

interface Cursor {
  focused: boolean;
  pair: number;
}

const moveCursor = (cursor: Cursor, change: Partial<Cursor>) => ({ ...cursor, ...change });

const isControl = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest("a,button,input,textarea,label,[role=dialog]") !== null;

const IDLE_MS = 3500;
const NARROW = 768;

interface OwnProps {
  actionsRef?: Ref<LetterHelixActions>;
  align?: number;
  autoPlay?: boolean;
  backFade?: number;
  editEvery?: number;
  hostRef?: RefObject<HTMLElement | null>;
  ink?: string;
  letterSize?: number;
  narrowAlign?: number;
  onRead?: (reading: PairReading | null) => void;
  paper?: string;
  radius?: number;
  reach?: number;
  sequence?: string;
  spacing?: number;
  speed?: number;
  twist?: number;
}

type LetterHelixProps = Omit<ComponentProps<"div">, keyof OwnProps> & OwnProps;

export const LetterHelix = ({
  actionsRef,
  align = 0.5,
  narrowAlign = align,
  autoPlay = true,
  backFade = 0.3,
  className,
  editEvery = 4,
  hostRef,
  ink = "#000000",
  letterSize = 12,
  onRead,
  paper = "#ffffff",
  radius = 150,
  reach = 12,
  sequence = "ATCG",
  spacing = 15,
  speed = 0.48,
  twist = 0.05,
  ...props
}: LetterHelixProps) => {
  const still = useReducedMotion() ?? false;
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const helix = useRef<Helix>(null);
  const repaint = useRef<(() => void) | null>(null);
  const touchedAt = useRef(Number.NEGATIVE_INFINITY);
  const [cursor, move] = useReducer(moveCursor, { focused: false, pair: 20 });

  const options: HelixOptions = {
    align,
    backFade,
    ink,
    letterSize,
    narrow: false,
    paper,
    radius,
    reach,
    spacing,
    speed,
    still,
    twist,
  };

  const latest = useRef({ focused: cursor.focused, narrowAlign, onRead, options, sequence });

  useEffect(() => {
    latest.current = { focused: cursor.focused, narrowAlign, onRead, options, sequence };
    const narrow = (root.current?.clientWidth ?? NARROW) < NARROW;
    helix.current?.setOptions(narrow ? { ...options, align: narrowAlign, narrow } : options);
    repaint.current?.();
  });

  useEffect(() => {
    helix.current?.seed(sequence);
    repaint.current?.();
  }, [sequence]);

  useEffect(() => {
    const start = (
      box: HTMLElement,
      surface: HTMLCanvasElement,
      context: CanvasRenderingContext2D,
    ) => {
      const strand = createHelix(latest.current.options, latest.current.sequence);
      const family = getComputedStyle(surface).fontFamily;
      const host = hostRef?.current ?? box;
      helix.current = strand;
      let frame = 0;
      let last = 0;
      let scale = 1;
      let onScreen = true;
      let told = "";
      let grip: { id: number; moved: number; time: number; x: number; y: number } | null = null;
      const pull = { x: 0, y: 0 };

      const tell = () => {
        const reading = strand.reading();
        const key = reading ? Object.values(reading).join(",") : "";

        if (key !== told) {
          told = key;
          latest.current.onRead?.(reading);
        }
      };

      const paint = (elapsed: number) => {
        strand.step(elapsed);
        strand.draw(context, scale, family);
        tell();
      };

      const measure = () => {
        scale = Math.min(2, window.devicePixelRatio || 1);
        surface.width = Math.round(box.clientWidth * scale);
        surface.height = Math.round(box.clientHeight * scale);
        strand.resize(box.clientWidth, box.clientHeight);
        const narrow = box.clientWidth < NARROW;
        strand.setOptions(
          narrow
            ? { ...latest.current.options, align: latest.current.narrowAlign, narrow }
            : latest.current.options,
        );
        repaint.current?.();
      };

      const tick = (time: number) => {
        const elapsed = last === 0 ? 0.016 : Math.min(0.05, (time - last) / 1000);
        last = time;
        paint(elapsed);
        frame = requestAnimationFrame(tick);
      };

      const sync = () => {
        cancelAnimationFrame(frame);
        last = 0;

        if (onScreen && !document.hidden && !still) {
          frame = requestAnimationFrame(tick);
        }
      };

      const locate = (event: PointerEvent) => {
        const bounds = box.getBoundingClientRect();

        return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      };

      const press = (event: PointerEvent) => {
        const at = locate(event);

        if (event.button !== 0 || isControl(event.target) || !strand.overHelix(at.x)) {
          return;
        }

        touchedAt.current = performance.now();
        grip = { id: event.pointerId, moved: 0, time: event.timeStamp, ...at };
        pull.x = 0;
        pull.y = 0;
        strand.grab();
      };

      const slideTo = (event: PointerEvent) => {
        const at = locate(event);
        const near = strand.overHelix(at.x) && !isControl(event.target);
        host.style.cursor = near ? "grab" : "";

        if (event.pointerType === "mouse") {
          strand.point(near ? at : null);

          if (!near && !latest.current.focused) {
            strand.select(null);
          }
        }

        if (near) {
          touchedAt.current = performance.now();
        }

        if (grip?.id === event.pointerId) {
          const dx = at.x - grip.x;
          const dy = at.y - grip.y;
          const seconds = Math.max(0.004, (event.timeStamp - grip.time) / 1000);
          grip.moved += Math.hypot(dx, dy);

          if (grip.moved > 5) {
            host.style.cursor = "grabbing";
            strand.select(null);
            const upright = event.pointerType === "mouse" || host.dataset.scrolls === undefined;
            strand.drag(dx, upright ? dy : 0);
            pull.x += (dx / seconds - pull.x) * 0.45;
            pull.y += ((upright ? dy : 0) / seconds - pull.y) * 0.45;
          }

          grip.x = at.x;
          grip.y = at.y;
          grip.time = event.timeStamp;
        }

        repaint.current?.();
      };

      const drop = (event: PointerEvent) => {
        if (grip?.id !== event.pointerId) {
          return;
        }

        const { moved, time } = grip;
        const at = locate(event);
        const stale = event.timeStamp - time > 90;
        grip = null;
        strand.release(stale ? 0 : pull.x, stale ? 0 : pull.y);
        const found = moved > 5 || event.type === "pointercancel" ? null : strand.pick(at.x, at.y);

        if (found) {
          strand.mutate(found.pair, found.side);
          strand.select(found.pair, found.side);
          move({ pair: found.pair });
        }

        repaint.current?.();
      };

      const leave = () => {
        strand.point(null);

        if (!latest.current.focused) {
          strand.select(null);
        }

        repaint.current?.();
      };

      const holdText = (event: Event) => {
        if (grip) {
          event.preventDefault();
        }
      };

      repaint.current = () => {
        if (still) {
          paint(0);
        }
      };

      measure();
      const sizes = new ResizeObserver(measure);
      sizes.observe(box);

      const views = new IntersectionObserver(([entry]) => {
        onScreen = entry?.isIntersecting ?? true;
        sync();
      });

      views.observe(box);
      document.addEventListener("visibilitychange", sync);
      host.addEventListener("pointerdown", press);
      window.addEventListener("pointermove", slideTo);
      window.addEventListener("pointerup", drop);
      window.addEventListener("pointercancel", drop);
      document.documentElement.addEventListener("pointerleave", leave);
      host.addEventListener("selectstart", holdText);
      sync();

      return () => {
        cancelAnimationFrame(frame);
        sizes.disconnect();
        views.disconnect();
        document.removeEventListener("visibilitychange", sync);
        host.removeEventListener("pointerdown", press);
        window.removeEventListener("pointermove", slideTo);
        window.removeEventListener("pointerup", drop);
        window.removeEventListener("pointercancel", drop);
        document.documentElement.removeEventListener("pointerleave", leave);
        host.removeEventListener("selectstart", holdText);
        helix.current = null;
        repaint.current = null;
      };
    };

    const context = canvas.current?.getContext("2d");

    return root.current && canvas.current && context
      ? start(root.current, canvas.current, context)
      : undefined;
  }, [hostRef, still]);

  useEffect(() => {
    let timer = 0;

    const resting = () =>
      autoPlay &&
      !still &&
      !document.hidden &&
      !latest.current.focused &&
      performance.now() - touchedAt.current > IDLE_MS;

    const act = () => {
      const strand = helix.current;

      if (!strand || !resting()) {
        return;
      }

      const pair = strand.centerPair();
      strand.select(pair);
      timer = window.setTimeout(() => {
        if (resting()) {
          strand.mutate(pair, 0);
          timer = window.setTimeout(() => {
            if (resting()) {
              strand.select(null);
            }
          }, 1300);
        }
      }, 750);
    };

    const first = window.setTimeout(act, 1800);
    const beat = window.setInterval(act, editEvery * 1000);

    return () => {
      window.clearTimeout(first);
      window.clearTimeout(timer);
      window.clearInterval(beat);
    };
  }, [autoPlay, editEvery, still]);

  useImperativeHandle(
    actionsRef,
    () => ({
      kick: (speed_: number) => helix.current?.kick(speed_),
      scrollBy: (pixels: number) => {
        helix.current?.scrollBy(pixels);
        repaint.current?.();
      },
      write: (motif: string) => {
        touchedAt.current = performance.now();
        helix.current?.write(motif);
        repaint.current?.();
      },
    }),
    [],
  );

  const goTo = (pair: number) => {
    touchedAt.current = performance.now();
    helix.current?.point(null);
    helix.current?.reveal(pair);
    helix.current?.select(pair, 0, true);
    move({ focused: true, pair });
    repaint.current?.();
  };

  return (
    <div
      data-slot="letter-helix"
      className={cn(
        "absolute inset-0 overflow-hidden [font-family:Helvetica,Arial,sans-serif]",
        className,
      )}
      {...props}
      ref={root}
    >
      <canvas ref={canvas} aria-hidden="true" className="size-full" />
      <Slider.Root
        value={-cursor.pair}
        min={1 - PAIRS}
        max={0}
        largeStep={10}
        className="sr-only"
        onValueChange={(value) => {
          goTo(-value);
        }}
        onKeyDown={(event) => {
          const letter = event.key.toUpperCase();

          const typed =
            event.key.length === 1 && isBase(letter) && !event.metaKey && !event.ctrlKey;

          if (typed || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            helix.current?.mutate(cursor.pair, 0, typed ? letter : undefined);
            goTo(typed ? (cursor.pair + 1) % PAIRS : cursor.pair);
          }
        }}
      >
        <Slider.Control>
          <Slider.Track>
            <Slider.Thumb
              aria-label="Base pair. Arrow keys move along the strand, A, C, G and T rewrite it"
              getAriaValueText={() => `Pair ${pairLabel(cursor.pair)}`}
              onFocus={(event) => {
                if (event.target.matches(":focus-visible")) {
                  goTo(cursor.pair);
                }
              }}
              onBlur={() => {
                move({ focused: false });
                helix.current?.select(null);
                repaint.current?.();
              }}
            />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    </div>
  );
};
