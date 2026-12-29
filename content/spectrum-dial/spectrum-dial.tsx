"use client";

import { useMemo, useRef } from "react";
import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { Menu } from "@base-ui/react/menu";
import { Slider } from "@base-ui/react/slider";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MapPinIcon } from "lucide-react";
import { cn } from "cn";

import { DAY_MINUTES, SPECTRUM_EVENTS, eventAt, formatTime, minuteAt } from "./clock";
import type { ClockFormat, SpectrumEvent } from "./clock";
import { DialRing } from "./dial-ring";
import { LightCanvas } from "./light-canvas";
import { DAY_SKY, createSky, inkFor } from "./sky";
import type { SkyKeyframe } from "./sky";
import { useDial } from "./use-dial";

const ASPECT = 4 / 3;
const INTER = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500&display=swap";

const ICON_BUTTON =
  "pointer-events-auto relative grid cursor-pointer place-items-center rounded-full outline-0 transition-[opacity,scale] duration-150 after:absolute after:-inset-[0.7em] after:rounded-full after:-outline-offset-2 focus-visible:after:outline-2 focus-visible:after:outline-current active:scale-90 [@media(hover:hover)]:hover:opacity-60";

const ScheduleIcon = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.3"
    strokeLinecap="round"
    className="size-[1.15em]"
  >
    <path d="M4 7h16M4 12h10M4 17h7" />
  </svg>
);

interface ScheduleMenuProps {
  current?: SpectrumEvent;
  events: SpectrumEvent[];
  format: ClockFormat;
  onOpenChange: (open: boolean) => void;
  onSelect: (minute: number) => void;
}

const ScheduleMenu = ({ current, events, format, onOpenChange, onSelect }: ScheduleMenuProps) => (
  <Menu.Root onOpenChange={onOpenChange}>
    <Menu.Trigger aria-label="Schedule" className={ICON_BUTTON}>
      <ScheduleIcon />
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner side="top" align="start" sideOffset={14} alignOffset={-10}>
        <Menu.Popup
          data-slot="spectrum-dial-schedule"
          className="origin-(--transform-origin) rounded-2xl bg-white/75 p-1.5 font-[Inter,ui-sans-serif,system-ui,sans-serif] text-sm text-[#121014] shadow-[0_12px_32px_rgb(20_16_60/0.18)] ring-1 ring-black/5 outline-0 backdrop-blur-xl transition-[opacity,scale] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none"
        >
          <Menu.RadioGroup
            value={current?.minute}
            onValueChange={(minute: number) => {
              onSelect(minute);
            }}
          >
            {events.map((event) => (
              <Menu.RadioItem
                key={event.minute}
                value={event.minute}
                closeOnClick
                className="flex min-h-9 cursor-pointer items-center gap-3 rounded-[10px] pr-4 pl-3 outline-0 select-none data-highlighted:bg-black/7"
              >
                <span className="min-w-[3.1em] tabular-nums">
                  {formatTime(event.minute, format)}
                </span>
                <span className="text-[#121014]/70">{event.label}</span>
                <Menu.RadioItemIndicator className="ml-auto size-1.5 rounded-full bg-[#121014]" />
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
);

interface EventLabelProps {
  label: string;
  sense: 1 | -1;
}

const EventLabel = ({ label, sense }: EventLabelProps) => {
  const shift = useReducedMotion() === true ? 0 : 100;

  return (
    <span className="relative grid h-[1.5em] min-w-0 overflow-hidden mask-[linear-gradient(transparent,black_18%,black_82%,transparent)]">
      <AnimatePresence initial={false} custom={sense}>
        <motion.span
          key={label}
          custom={sense}
          variants={{
            enter: (direction: number) => ({ opacity: 0, y: `${direction * shift}%` }),
            exit: (direction: number) => ({ opacity: 0, y: `${direction * -shift}%` }),
            rest: { opacity: 1, y: "0%" },
          }}
          initial="enter"
          animate="rest"
          exit="exit"
          transition={{ bounce: 0.1, type: "spring", visualDuration: 0.32 }}
          className="col-start-1 row-start-1 truncate leading-[1.5em]"
        >
          {label}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

interface DialHudProps {
  current?: SpectrumEvent;
  events: SpectrumEvent[];
  format: ClockFormat;
  ink: ReturnType<typeof inkFor>;
  minute: number;
  onHold: (held: boolean) => void;
  onSelect: (minute: number) => void;
  sense: 1 | -1;
}

const DialHud = ({
  current,
  events,
  format,
  ink,
  minute,
  onHold,
  onSelect,
  sense,
}: DialHudProps) => (
  <div
    data-slot="spectrum-dial-hud"
    className={cn(
      "pointer-events-none absolute right-[5cqw] bottom-[4.6cqw] left-[5cqw] flex flex-col gap-[0.9em] text-[max(13px,3.4cqw)] transition-colors duration-300",
      ink === "dark" ? "text-[#121014]" : "text-white",
    )}
  >
    <div className="flex gap-[1em]">
      <ScheduleMenu
        current={current}
        events={events}
        format={format}
        onOpenChange={onHold}
        onSelect={onSelect}
      />
      <Button
        aria-label="Go to the time now"
        className={ICON_BUTTON}
        onClick={() => {
          const now = new Date();

          onHold(false);
          onSelect(now.getHours() * 60 + now.getMinutes());
        }}
      >
        <MapPinIcon aria-hidden strokeWidth={1.3} className="size-[1.15em]" />
      </Button>
    </div>
    <div aria-hidden className="flex items-baseline gap-[0.75em]">
      <span className="text-[1.06em] leading-[1.5em] whitespace-nowrap tabular-nums">
        {formatTime(minute, format)}
      </span>
      <span className="min-w-0 opacity-90">
        <EventLabel label={current?.label ?? ""} sense={sense} />
      </span>
    </div>
  </div>
);

interface SpectrumDialOwnProps {
  /** Minutes after midnight. */
  value?: number;
  defaultValue?: number;
  onValueChange?: (minute: number) => void;
  /** What the dial clicks into, in any order. */
  events?: SpectrumEvent[];
  /** Colours of the light through the day. */
  sky?: readonly SkyKeyframe[];
  label?: string;
  format?: ClockFormat;
  /** Minutes per arrow key, and what the dial rounds to between events. */
  step?: number;
  /** How hard events pull the dial in, 0 to 1. */
  detents?: number;
  /** How far a flick carries, 0 to 1. */
  inertia?: number;
  /** Overshoot when the light settles, 0 to 0.6. */
  bounce?: number;
  /** Size of the spectrum. */
  reach?: number;
  /** Degrees to rotate every colour by. */
  hue?: number;
  /** How far the colour channels split while the light moves, 0 to 1. */
  dispersion?: number;
  grain?: number;
  /** How much the bands breathe at rest, 0 to 1. */
  drift?: number;
  /** Lets the emblem open into a full dial while turning. */
  ring?: boolean;
  /** Tours the events by itself until touched, and again once left alone. */
  autoplay?: boolean;
  /** Seconds between autoplay stops. */
  pace?: number;
}

export type SpectrumDialProps = SpectrumDialOwnProps &
  Omit<ComponentProps<"div">, keyof SpectrumDialOwnProps | "children">;

/** A card of light that is its own dial: turn it anywhere and it swings through a day. */
export const SpectrumDial = ({
  value,
  defaultValue = 540,
  onValueChange,
  events = SPECTRUM_EVENTS,
  sky: keyframes = DAY_SKY,
  label = "Time of day",
  format = "24h",
  step = 15,
  detents = 0.6,
  inertia = 0.6,
  bounce = 0.16,
  reach = 1,
  hue = 0,
  dispersion = 0.6,
  grain = 0.3,
  drift = 0.4,
  ring = true,
  autoplay = false,
  pace = 1.6,
  className,
  style,
  ...props
}: SpectrumDialProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const schedule = useMemo(
    () => events.toSorted((first, second) => first.minute - second.minute),
    [events],
  );

  const eventHours = useMemo(() => schedule.map((event) => event.minute / 60), [schedule]);
  const sky = useMemo(() => createSky(keyframes, { hue, reach }), [keyframes, hue, reach]);

  const { handleKeyDown, hold, minute, open, sense, surfaceHandlers, travelTo, turn } = useDial({
    autoplay,
    bounce,
    defaultValue,
    detents,
    events: schedule,
    inertia,
    onValueChange,
    pace,
    step,
    value,
  });

  const current = eventAt(schedule, minute);
  const time = formatTime(minute, format);

  const inkOver = (...points: [number, number][]) =>
    inkFor(points.map(([x, y]) => sky.colorAt(minute / 60, x, y, ASPECT)));

  return (
    <div
      {...props}
      data-slot="spectrum-dial"
      className={cn(
        "@container-size relative aspect-[4/3] w-[400px] overflow-hidden rounded-[2cqw] font-[Inter,ui-sans-serif,system-ui,sans-serif] outline-offset-4 outline-[#7f8cff] select-none has-[[data-slot=spectrum-dial-thumb]_input:focus-visible]:outline-2",
        className,
      )}
      style={{ background: sky.toCss(minute / 60), ...style }}
    >
      <link rel="stylesheet" href={INTER} precedence="default" />
      <LightCanvas turn={turn} sky={sky} grain={grain} drift={drift} dispersion={dispersion} />
      <Slider.Root
        value={minuteAt(minute / 60, step)}
        min={0}
        max={DAY_MINUTES - step}
        step={step}
        onValueChange={(next) => {
          travelTo(next);
        }}
        onKeyDownCapture={handleKeyDown}
        className="absolute inset-0"
      >
        <Slider.Control className="pointer-events-none absolute inset-0">
          <Slider.Track className="size-full">
            <Slider.Thumb
              inputRef={inputRef}
              aria-label={label}
              getAriaValueText={() => (current ? `${time}, ${current.label}` : time)}
              data-slot="spectrum-dial-thumb"
              className="size-px opacity-0"
            />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <div
        aria-hidden
        data-slot="spectrum-dial-surface"
        className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
        {...surfaceHandlers}
        onClick={() => {
          inputRef.current?.focus({ focusVisible: false, preventScroll: true });
        }}
      />
      <DialRing
        open={open && ring}
        eventHours={eventHours}
        turn={turn}
        emblemInk={inkOver([0.08, 0.1])}
        ringInk={inkOver([0.5, 0.13], [0.5, 0.87], [0.22, 0.5], [0.78, 0.5])}
      />
      <DialHud
        current={current}
        events={schedule}
        format={format}
        ink={inkOver([0.08, 0.9], [0.4, 0.9], [0.08, 0.8])}
        minute={minute}
        sense={sense}
        onHold={hold}
        onSelect={travelTo}
      />
    </div>
  );
};
