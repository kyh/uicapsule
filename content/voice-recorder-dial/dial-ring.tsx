"use client";

import { useRef } from "react";
import type { ComponentProps, PointerEvent } from "react";
import { Button } from "@base-ui/react/button";
import { Slider } from "@base-ui/react/slider";
import { cn } from "cn";
import { CircleIcon, PauseIcon } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useAnimationFrame,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import type { Target } from "motion/react";

import { useVoiceRecorder } from "./recorder-context";
import { readTick } from "./take";
import type { RecorderStatus } from "./take";

const CANVAS = 320;
const TICK_RADIUS = 105;
const TICK_BASE = 4;
const GRAB_RADIUS = 48;

const TICK_SPRING = { damping: 26, stiffness: 360 };
const LIT_RATE = 14;
const FRAME_CAP = 1 / 30;

const POP = { damping: 24, stiffness: 420, type: "spring" } as const;

const MAIN_LABEL = {
  idle: "Start recording",
  paused: "Stop recording",
  recording: "Stop recording",
  stopped: "Record a new take",
} satisfies Record<RecorderStatus, string>;

const ICON = {
  idle: { borderRadius: 8, opacity: 1, scale: 1 },
  paused: { borderRadius: 2, opacity: 0.6, scale: 0.75 },
  recording: { borderRadius: 2.7, opacity: 1, scale: 0.75 },
  stopped: { borderRadius: 8, opacity: 1, scale: 1 },
} satisfies Record<RecorderStatus, Target>;

const DialCanvas = () => {
  const { deckRef, ink, jitter, lapSeconds, level, muted, reach, status, ticks, turn } =
    useVoiceRecorder();

  const reduceMotion = useReducedMotion() ?? false;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const inkRef = useRef({
    length: new Float32Array(0),
    lit: new Float32Array(0),
    now: 0,
    velocity: new Float32Array(0),
  });

  useAnimationFrame((now) => {
    const canvas = canvasRef.current;
    const pen = canvas?.getContext("2d");
    const { take } = deckRef.current;

    if (!canvas || !pen || !take) {
      return;
    }

    const store = inkRef.current;
    const fresh = store.length.length !== ticks;

    if (fresh) {
      store.length = new Float32Array(ticks);
      store.lit = new Float32Array(ticks);
      store.velocity = new Float32Array(ticks);
    }

    const delta = Math.min(FRAME_CAP, (now - store.now) / 1000);
    store.now = now;

    const density = Math.min(3, window.devicePixelRatio || 1);
    const side = Math.round(CANVAS * density);

    if (canvas.width !== side) {
      canvas.width = side;
      canvas.height = side;
    }

    pen.setTransform(density, 0, 0, density, side / 2, side / 2);
    pen.clearRect(-CANVAS / 2, -CANVAS / 2, CANVAS, CANVAS);
    pen.lineWidth = 1.5;

    const loudness = level.get();
    const snap = fresh || reduceMotion;

    for (let index = 0; index < ticks; index += 1) {
      const goal = readTick({
        index,
        lapSeconds,
        level: reduceMotion ? 0 : loudness,
        now: reduceMotion ? 0 : now,
        status,
        take,
        ticks,
        turn: turn.get(),
      });

      const length = store.length[index] ?? 0;
      const velocity = store.velocity[index] ?? 0;
      const lit = store.lit[index] ?? 0;
      const quiver = goal.length > 0.03 ? Math.random() * loudness * jitter * 0.4 : 0;
      const target = goal.length + (snap ? 0 : quiver);

      const pull = (target - length) * TICK_SPRING.stiffness - velocity * TICK_SPRING.damping;
      const nextVelocity = snap ? 0 : velocity + pull * delta;
      const nextLength = snap ? target : length + nextVelocity * delta;
      const nextLit = snap ? goal.lit : lit + (goal.lit - lit) * (1 - Math.exp(-delta * LIT_RATE));

      store.velocity[index] = nextVelocity;
      store.length[index] = nextLength;
      store.lit[index] = nextLit;

      const angle = (index / ticks) * Math.PI * 2;
      const reachOut = TICK_RADIUS + TICK_BASE + Math.max(0, nextLength) * reach;

      pen.beginPath();
      pen.moveTo(Math.sin(angle) * TICK_RADIUS, -Math.cos(angle) * TICK_RADIUS);
      pen.lineTo(Math.sin(angle) * reachOut, -Math.cos(angle) * reachOut);
      pen.globalAlpha = (1 - nextLit) * 0.7;
      pen.strokeStyle = muted;
      pen.stroke();
      pen.globalAlpha = nextLit * 0.85;
      pen.strokeStyle = ink;
      pen.stroke();
    }
  });

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      data-slot="voice-recorder-dial-ticks"
      className="pointer-events-none absolute -inset-5 size-80"
    />
  );
};

const DialHead = () => {
  const { accent, elapsed, position, seek, status, turn } = useVoiceRecorder();
  const finished = status === "stopped";
  const duration = Math.max(0.1, elapsed.get());

  return (
    <motion.div
      className={cn("pointer-events-none absolute inset-0", status === "idle" && "invisible")}
      style={{ rotate: turn }}
    >
      <Slider.Root
        data-slot="voice-recorder-dial-head"
        className="absolute top-[52px] left-1/2 size-0"
        disabled={!finished}
        max={duration}
        min={0}
        step={0.1}
        largeStep={1}
        value={finished ? Math.min(duration, position ?? duration) : 0}
        onValueChange={seek}
      >
        <Slider.Thumb
          aria-label="Review position"
          getAriaValueText={(_, value) => `${value.toFixed(1)} of ${duration.toFixed(1)} seconds`}
          className="grid size-4 place-items-center rounded-full outline-offset-2 outline-current has-focus-visible:outline-2"
        >
          <motion.span
            className="block size-4 rounded-full"
            initial={false}
            animate={{
              opacity: status === "paused" ? [1, 0.25, 1] : 1,
              scale: finished ? 0.95 : 0.5,
            }}
            transition={
              status === "paused"
                ? { duration: 1.4, ease: "easeInOut", repeat: Infinity, scale: POP }
                : POP
            }
            style={{
              backgroundColor: accent,
              boxShadow: `0 0 12px color-mix(in srgb, ${accent} 55%, transparent)`,
            }}
          />
        </Slider.Thumb>
      </Slider.Root>
    </motion.div>
  );
};

const RecordButton = () => {
  const { accent, level, setStatus, status } = useVoiceRecorder();
  const active = status === "recording" || status === "paused";
  const swell = useSpring(level, { damping: 22, stiffness: 260 });
  const haloScale = useTransform(swell, [0, 1], [1, 1.6]);
  const haloOpacity = useTransform(swell, [0, 0.15, 1], [0, 0.18, 0.32]);

  return (
    <div className="relative z-10 size-[60px]">
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full border border-current"
        style={{ opacity: haloOpacity, scale: haloScale }}
      />
      <Button
        data-slot="voice-recorder-dial-record"
        aria-label={MAIN_LABEL[status]}
        onClick={() => {
          setStatus(active ? "stopped" : "recording");
        }}
        className="relative grid size-full cursor-pointer place-items-center rounded-full border border-current/55 outline-offset-4 outline-current transition-[scale,border-color] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-current/85 focus-visible:outline-2 active:scale-95 motion-reduce:transition-none [@media(hover:hover)]:hover:scale-105 [@media(hover:hover)]:hover:active:scale-95"
      >
        <motion.span
          className="block size-4"
          initial={false}
          animate={ICON[status]}
          transition={POP}
          style={{
            backgroundColor: accent,
            boxShadow: `0 0 13px color-mix(in srgb, ${accent} ${status === "recording" ? 45 : 0}%, transparent)`,
          }}
        />
      </Button>
    </div>
  );
};

const PauseButton = () => {
  const { accent, setStatus, status } = useVoiceRecorder();
  const paused = status === "paused";
  const shown = paused || status === "recording";

  return (
    <AnimatePresence initial={false}>
      {shown ? (
        <motion.div
          key="pause"
          className="absolute top-1/2 left-1/2 -mt-3.5 -ml-3.5 size-7"
          initial={{ opacity: 0, scale: 0.4, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 58 }}
          exit={{ opacity: 0, scale: 0.4, y: 20 }}
          transition={POP}
        >
          <Button
            data-slot="voice-recorder-dial-pause"
            aria-label={paused ? "Resume recording" : "Pause recording"}
            onClick={() => {
              setStatus(paused ? "recording" : "paused");
            }}
            className="relative grid size-full cursor-pointer place-items-center rounded-full opacity-70 outline-offset-2 outline-current transition-[scale,opacity] duration-200 after:absolute after:-inset-x-2 after:-top-1 after:-bottom-2 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 active:scale-90"
          >
            {paused ? (
              <CircleIcon aria-hidden className="size-3" style={{ color: accent, fill: accent }} />
            ) : (
              <PauseIcon aria-hidden className="size-3.5 fill-current" strokeWidth={0} />
            )}
          </Button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};

const angleAt = (event: PointerEvent<HTMLDivElement>) => {
  const box = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - (box.left + box.width / 2);
  const y = event.clientY - (box.top + box.height / 2);

  return {
    distance: Math.hypot(x, y),
    turn: ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360,
  };
};

/** The dial itself: tick ring, head, record button and pause button. */
export const VoiceRecorderDialRing = ({ className, children, ...props }: ComponentProps<"div">) => {
  const { deckRef, elapsed, muted, seek, status } = useVoiceRecorder();
  const reduceMotion = useReducedMotion() ?? false;
  const trackTurn = useTransform(elapsed, (seconds) => (reduceMotion ? 0 : seconds * 6));
  const grabRef = useRef<{ last: number; total: number } | null>(null);
  const finished = status === "stopped";

  const seekToTurn = (degrees: number) => {
    seek((Math.min(360, Math.max(0, degrees)) / 360) * elapsed.get());
  };

  const release = () => {
    grabRef.current = null;
    deckRef.current.grabbed = false;
  };

  return (
    <div
      {...props}
      data-slot="voice-recorder-dial-ring"
      data-status={status}
      className={cn(
        "relative flex size-[280px] items-center justify-center rounded-full",
        finished && "cursor-grab touch-none active:cursor-grabbing",
        className,
      )}
      onPointerDown={(event) => {
        const point = angleAt(event);

        if (!finished || event.button !== 0 || point.distance < GRAB_RADIUS) {
          return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        grabRef.current = { last: point.turn, total: point.turn };
        deckRef.current.grabbed = true;
        seekToTurn(point.turn);
      }}
      onPointerMove={(event) => {
        const grab = grabRef.current;

        if (!grab) {
          return;
        }

        const { turn } = angleAt(event);
        const step = ((turn - grab.last + 540) % 360) - 180;
        grab.last = turn;
        grab.total += step;
        seekToTurn(grab.total);
      }}
      onLostPointerCapture={release}
    >
      <motion.span
        aria-hidden
        className="pointer-events-none absolute size-44 rounded-full border border-dashed"
        style={{ borderColor: muted, rotate: trackTurn }}
      />
      <DialCanvas />
      <RecordButton />
      <PauseButton />
      <DialHead />
      {children}
    </div>
  );
};
