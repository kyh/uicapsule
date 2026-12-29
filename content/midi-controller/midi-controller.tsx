"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties, ComponentProps, KeyboardEvent } from "react";
import { motion, useTransform } from "motion/react";
import { cn } from "cn";

import type { Performer, PerformerStatus } from "./performer";
import type { Take } from "./take";

import { Fader } from "./fader";
import { FilterKnob } from "./filter-knob";
import { createPerformer } from "./performer";
import { DEMO_TAKE } from "./take";
import { Transport } from "./transport";
import { TriggerPad } from "./trigger-pad";
import { useShow } from "./use-show";
import { XyPad } from "./xy-pad";

export { type LaneId, type LanePoint, type PadHit, type Take, DEMO_TAKE } from "./take";

const WIDE = { height: 440, width: 720 };
const TALL = { height: 760, width: 392 };
const TALL_BELOW = 560;

const DEFAULT_LABELS = {
  attack: "atk",
  brand: "SYNTH-ONE",
  decay: "dec",
  filter: "Master filter",
  pads: "Sample trigger",
  release: "rel",
  sound: "Sound",
  sustain: "sus",
  transport: "Transport",
  xy: "Oscillator X/Y",
};

export type ControllerLabels = typeof DEFAULT_LABELS;

const FADERS = [
  { lane: "attack", name: "Attack" },
  { lane: "decay", name: "Decay" },
  { lane: "sustain", name: "Sustain" },
  { lane: "release", name: "Release" },
] as const;

const SCREWS = [
  "top-3 left-3 rotate-15",
  "top-3 right-3 -rotate-30",
  "bottom-3 left-3 rotate-60",
  "right-3 bottom-3 rotate-10",
] as const;

const PANEL =
  "relative flex rounded-[1.6em] bg-[#151618] p-5 shadow-[inset_0_0.3em_0.6em_rgb(0_0_0/0.8),inset_0_1px_0.2em_rgb(0_0_0/0.9),0_1px_0_rgb(255_255_255/0.05)]";

const LABEL =
  "text-[0.9em] font-bold tracking-[0.11em] text-[#7a7a7a] uppercase [text-shadow:0_-1px_0_#000]";

const Screw = ({ className }: { className: string }) => (
  <span
    aria-hidden
    className={cn(
      "absolute size-3 rounded-full bg-[radial-gradient(circle_at_30%_30%,#555,#111)] shadow-[0_1px_0.2em_rgb(0_0_0/0.8),inset_0_1px_1px_rgb(255_255_255/0.2)]",
      "before:absolute before:top-1/2 before:left-1/2 before:h-[60%] before:w-[15%] before:-translate-1/2 before:rotate-45 before:bg-black/70 after:absolute after:top-1/2 after:left-1/2 after:h-[15%] after:w-[60%] after:-translate-1/2 after:rotate-45 after:bg-black/70",
      className,
    )}
  />
);

const LED =
  "size-1.5 rounded-full border border-[#111] bg-[#333] shadow-[inset_0_1px_0.2em_rgb(0_0_0/0.9)]";

interface StatusLightsProps {
  accentColor: string;
  padColor: string;
  performer: Performer;
  recordColor: string;
  writing: boolean;
}

const StatusLights = ({
  accentColor,
  padColor,
  performer,
  recordColor,
  writing,
}: StatusLightsProps) => {
  const activity = useTransform(() => Math.max(...performer.pads.map((pad) => pad.level.get())));

  return (
    <div aria-hidden className="absolute top-[0.9em] right-9 flex gap-2">
      <span
        className={LED}
        style={{ backgroundColor: accentColor, boxShadow: `0 0 0.6em ${accentColor}` }}
      />
      <span className={cn(LED, "relative")}>
        <motion.span
          className="absolute inset-0 rounded-full"
          style={{
            backgroundColor: padColor,
            boxShadow: `0 0 0.8em ${padColor}`,
            opacity: activity,
          }}
        />
      </span>
      <span
        className={LED}
        style={
          writing
            ? { backgroundColor: recordColor, boxShadow: `0 0 0.8em ${recordColor}` }
            : undefined
        }
      />
    </div>
  );
};

const usePerformer = (take: Take) => {
  const [loaded, setLoaded] = useState(() => ({ performer: createPerformer(take), take }));

  if (loaded.take !== take) {
    setLoaded({ performer: createPerformer(take), take });
  }

  return loaded.performer;
};

const serverStatus: PerformerStatus = {
  mode: "idle",
  showing: true,
  sound: false,
  take: DEMO_TAKE,
};

export interface MidiControllerProps {
  /** Puck, knob pointer and power light. */
  accentColor?: string;
  /** Plays the take by itself until someone touches the hardware, and again after six idle seconds. */
  autoPlay?: boolean;
  chassisColor?: string;
  /** Strength of every light, 0 to 2. */
  glow?: number;
  labels?: Partial<ControllerLabels>;
  /** Called with each finished recording. */
  onRecord?: (take: Take) => void;
  /** Lit pads and the lines on the faders. */
  padColor?: string;
  recordColor?: string;
  /** Width in pixels; it shrinks to fit, and stands upright in a narrow parent. */
  size?: number;
  /** Playback rate. */
  speed?: number;
  /** Performance loaded at mount. */
  take?: Take;
  /** Degrees the hardware leans away. */
  tilt?: number;
  /** Seconds the puck's trail stays lit. */
  trail?: number;
}

export const MidiController = ({
  accentColor = "#66c2d9",
  autoPlay = false,
  chassisColor = "#2a2e33",
  glow = 1,
  labels,
  onRecord,
  padColor = "#b8c96c",
  recordColor = "#d84848",
  size = 960,
  speed = 1,
  take = DEMO_TAKE,
  tilt = 5,
  trail = 0.7,
  className,
  style,
  ...props
}: MidiControllerProps & Omit<ComponentProps<"div">, keyof MidiControllerProps>) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const performer = usePerformer(take);
  const [width, setWidth] = useState(size);
  const status = useSyncExternalStore(performer.subscribe, performer.status, () => serverStatus);
  const text = { ...DEFAULT_LABELS, ...labels };
  const tall = width < TALL_BELOW;
  const frame = tall ? TALL : WIDE;
  const scale = width / frame.width;
  const writing = status.mode === "recording" || status.mode === "overdub";
  const wake = useShow(performer, autoPlay);

  useLayoutEffect(() => {
    const root = rootRef.current;

    if (!root) {
      return () => null;
    }

    const observer = new ResizeObserver(() => {
      setWidth(root.clientWidth);
    });

    setWidth(root.clientWidth);
    observer.observe(root);

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    performer.setSpeed(speed);
  }, [performer, speed]);

  useEffect(() => {
    if (status.take !== take) {
      onRecord?.(status.take);
    }
  }, [onRecord, status.take, take]);

  const onKey = (event: KeyboardEvent, run: (index: number) => void) => {
    const index = Number(event.key) - 1;

    if (performer.pads[index] && !event.repeat && !event.metaKey && !event.ctrlKey) {
      run(index);
    }
  };

  const paint: CSSProperties & Record<`--${string}`, number | string> = {
    "--accent": accentColor,
    "--glow": glow,
    "--spacing": `${String(4 * scale)}px`,
    "--record": recordColor,
    ...style,
    height: frame.height * scale,
    maxWidth: size,
  };

  return (
    <div
      data-slot="midi-controller"
      {...props}
      ref={rootRef}
      className={cn(
        "relative w-full font-['SF_Mono','Roboto_Mono',ui-monospace,Menlo,monospace] text-[#888] select-none",
        className,
      )}
      style={paint}
      onPointerDownCapture={wake}
      onKeyDownCapture={(event) => {
        wake(event);
        onKey(event, (index) => {
          performer.hit(index, 0.85);
        });
      }}
      onKeyUpCapture={(event) => {
        onKey(event, performer.lift);
      }}
    >
      <div
        data-slot="midi-controller-chassis"
        className={cn(
          "absolute top-1/2 left-1/2 grid gap-6 rounded-[3.2em] border border-black p-6 shadow-[0_3em_6em_-1em_rgb(0_0_0/0.8),0_1em_2em_-0.5em_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.1),inset_0_-1px_0_rgb(0_0_0/0.5)]",
          tall
            ? "grid-cols-[1.45fr_1fr] grid-rows-[31em_1fr] gap-4 p-7"
            : "grid-cols-[1.2fr_1.5fr_0.8fr]",
        )}
        style={{
          backgroundImage: `linear-gradient(145deg, ${chassisColor}, color-mix(in oklab, ${chassisColor} 55%, #0b0c0d))`,
          fontSize: 10 * scale,
          height: frame.height * scale,
          transform: `translate(-50%, -50%) perspective(${String(1000 * scale)}px) rotateX(${String(tilt)}deg)`,
          width: frame.width * scale,
        }}
      >
        {SCREWS.map((screw) => (
          <Screw key={screw} className={screw} />
        ))}
        <div className="absolute top-1 left-1/2 z-10 -translate-x-1/2 rounded-[0.4em] border border-[#333] bg-[#111] px-4 empty:hidden py-1 text-[1em] leading-none tracking-[0.2em] whitespace-nowrap text-[#888] shadow-[0_0.2em_0.5em_rgb(0_0_0/0.5)]">
          {text.brand}
        </div>
        <StatusLights
          accentColor={accentColor}
          padColor={padColor}
          performer={performer}
          recordColor={recordColor}
          writing={writing}
        />

        <section
          aria-label={text.xy}
          className={cn(
            PANEL,
            "min-h-0 flex-col items-center justify-between",
            tall && "col-span-2",
          )}
        >
          <span className={LABEL}>{text.xy}</span>
          <XyPad
            color={accentColor}
            labels={[`${text.xy}, X`, `${text.xy}, Y`]}
            performer={performer}
            take={status.take}
            scale={scale}
            trail={trail}
            className={cn("w-full", tall ? "my-3 min-h-0 flex-1" : "mt-3 aspect-square")}
          />
          <Transport
            color={accentColor}
            label={text.transport}
            mode={status.mode}
            performer={performer}
            recordColor={recordColor}
            sound={status.sound}
            soundLabel={text.sound}
          />
        </section>

        <section
          aria-label="Envelope"
          className={cn(PANEL, "min-h-0 justify-center", tall ? "gap-0 px-3" : "gap-4")}
        >
          {FADERS.map(({ lane, name }) => (
            <Fader
              key={lane}
              color={padColor}
              label={text[lane]}
              lane={lane}
              name={name}
              performer={performer}
            />
          ))}
        </section>

        <section
          aria-label={text.pads}
          className={cn(PANEL, "min-h-0 flex-col items-center gap-5", tall && "px-4")}
        >
          <div className="flex flex-col items-center gap-1">
            <span className={cn(LABEL, "whitespace-nowrap")}>{text.filter}</span>
            <FilterKnob color={accentColor} label={text.filter} performer={performer} />
          </div>
          <div className="grid min-h-0 w-full flex-1 grid-cols-2 grid-rows-2 gap-3">
            {performer.pads.map((deck, index) => (
              <TriggerPad
                key={index}
                color={padColor}
                deck={deck}
                index={index}
                performer={performer}
              />
            ))}
          </div>
          <span className={cn(LABEL, "whitespace-nowrap")}>{text.pads}</span>
        </section>
      </div>
    </div>
  );
};
