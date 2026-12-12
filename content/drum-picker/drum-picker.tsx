"use client";

import { useMemo, createContext, use, useState } from "react";
import type { ComponentProps, FC } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

type Align = "left" | "center" | "right";

export type ClockFormat = "12h" | "24h";

const ALIGN_CLASS = {
  center: "justify-center",
  left: "justify-start pl-2",
  right: "justify-end pr-2",
} satisfies Record<Align, string>;

const PERIODS = ["AM", "PM"];
const PERSPECTIVE = 780;
const FOG_RATIO = 0.24;
const FONT_RATIO = 0.72;

const tint = (color: string, percent: number) =>
  `color-mix(in srgb, ${color} ${percent}%, transparent)`;

const range = (length: number, toLabel: (index: number) => string) =>
  Array.from({ length }, (_, index) => toLabel(index));

const pad = (value: number) => String(value).padStart(2, "0");

const clampIndex = (index: number, length: number) => Math.min(length - 1, Math.max(0, index));

interface WheelGeometry {
  itemHeight: number;
  visibleItems: number;
  curvature: number;
}

interface WheelItemProps extends WheelGeometry {
  y: MotionValue<number>;
  index: number;
  label: string;
  align: Align;
  color: string;
}

const WheelItem: FC<WheelItemProps> = ({
  y,
  index,
  label,
  align,
  color,
  itemHeight,
  visibleItems,
  curvature,
}) => {
  const edge = visibleItems / 2;
  const fade = Math.max(edge - 1.5, 0.5);
  const distance = useTransform(y, (value) => (value + index * itemHeight) / itemHeight);
  const rotateX = useTransform(distance, [-edge, 0, edge], [-curvature, 0, curvature]);
  const opacity = useTransform(distance, [-edge, -fade, 0, fade, edge], [0, 0.35, 1, 0.35, 0]);
  const scale = useTransform(distance, [-edge, 0, edge], [0.82, 1, 0.82]);

  return (
    <motion.div
      style={{
        color,
        fontSize: Math.round(itemHeight * FONT_RATIO),
        height: itemHeight,
        opacity,
        rotateX,
        scale,
        transformPerspective: PERSPECTIVE,
      }}
      className={cn("flex items-center tabular-nums", ALIGN_CLASS[align])}
    >
      {label}
    </motion.div>
  );
};

interface WheelProps extends WheelGeometry {
  items: string[];
  initialIndex: number;
  onChange: (index: number) => void;
  width: string;
  align: Align;
  color: string;
  glide: number;
  momentum: number;
}

const Wheel: FC<WheelProps> = ({
  items,
  initialIndex,
  onChange,
  width,
  align,
  color,
  itemHeight,
  visibleItems,
  curvature,
  glide,
  momentum,
}) => {
  const wheelHeight = itemHeight * visibleItems;
  const y = useMotionValue(-initialIndex * itemHeight);

  useMotionValueEvent(y, "change", (value) => {
    onChange(clampIndex(Math.round(-value / itemHeight), items.length));
  });

  const step = (direction: number) => {
    const target = clampIndex(Math.round(-y.get() / itemHeight) + direction, items.length);
    void animate(y, -target * itemHeight, { duration: 0.16 });
  };

  return (
    <div
      onWheel={(event) => {
        step(Math.sign(event.deltaY));
      }}
      className={cn("relative", width)}
      style={{ height: wheelHeight }}
    >
      <div className="absolute inset-0 overflow-hidden" style={{ perspective: PERSPECTIVE }}>
        <motion.div
          drag="y"
          style={{ paddingTop: (wheelHeight - itemHeight) / 2, y }}
          dragConstraints={{
            bottom: 0,
            top: -(items.length - 1) * itemHeight,
          }}
          dragElastic={0.12}
          dragTransition={{
            bounceDamping: 28,
            bounceStiffness: 320,
            modifyTarget: (target) => Math.round(target / itemHeight) * itemHeight,
            power: momentum,
            timeConstant: glide,
          }}
          className="cursor-grab active:cursor-grabbing"
        >
          {items.map((label, index) => (
            <WheelItem
              key={label}
              y={y}
              index={index}
              label={label}
              align={align}
              color={color}
              itemHeight={itemHeight}
              visibleItems={visibleItems}
              curvature={curvature}
            />
          ))}
        </motion.div>
      </div>
    </div>
  );
};

interface ClockOptions {
  format?: ClockFormat;
  minuteStep?: number;
  initialHour?: number;
  initialMinute?: number;
}

interface WheelOptions {
  itemHeight?: number;
  visibleItems?: number;
  curvature?: number;
  glide?: number;
  momentum?: number;
}

const resolveClock = ({
  format = "12h",
  minuteStep = 1,
  initialHour = 9,
  initialMinute = 41,
}: ClockOptions) => {
  const is12h = format === "12h";
  const hours = is12h ? range(12, (index) => String(index + 1)) : range(24, pad);
  const minutes = range(Math.ceil(60 / minuteStep), (index) => pad(index * minuteStep));

  return {
    hours,
    is12h,
    minutes,
    startHourIndex: is12h ? (initialHour % 12 || 12) - 1 : initialHour,
    startMinuteIndex: clampIndex(Math.round(initialMinute / minuteStep), minutes.length),
    startPeriodIndex: initialHour >= 12 ? 1 : 0,
  };
};

const resolveWheel = ({
  itemHeight = 38,
  visibleItems = 7,
  curvature = 62,
  glide = 220,
  momentum = 0.55,
}: WheelOptions) => ({ curvature, glide, itemHeight, momentum, visibleItems });

/** Props for {@link DrumPicker}. Clock values apply at mount; remount to change them. */
export interface DrumPickerProps extends ClockOptions, WheelOptions {
  title?: string;
  hint?: string;
  fog?: boolean;
  accent?: string;
  surface?: string;
  textColor?: string;
}

const DrumPickerContext = createContext<
  | (Pick<Required<DrumPickerProps>, "accent" | "fog" | "itemHeight" | "textColor" | "title"> & {
      fogHeight: number;
      hour: string;
      hours: string[];
      is12h: boolean;
      minute: string;
      minutes: string[];
      period: string;
      setHourIndex: (index: number) => void;
      setMinuteIndex: (index: number) => void;
      setPeriodIndex: (index: number) => void;
      startHourIndex: number;
      startMinuteIndex: number;
      startPeriodIndex: number;
      wheel: ReturnType<typeof resolveWheel>;
    })
  | null
>(null);

const useDrumPicker = () => {
  const context = use(DrumPickerContext);

  if (!context) {
    throw new Error("DrumPicker parts must be used within DrumPicker.");
  }

  return context;
};

export const DrumPicker = ({
  children,
  title = "Alarm",
  hint = "",
  fog = true,
  accent = "#ef481b",
  surface = "#eae9df",
  textColor = "#25251f",
  format,
  minuteStep,
  initialHour,
  initialMinute,
  itemHeight: itemHeightProp,
  visibleItems,
  curvature,
  glide,
  momentum,
  className,
  style,
  ...props
}: DrumPickerProps & Omit<ComponentProps<"div">, keyof DrumPickerProps>) => {
  const { hours, is12h, minutes, startHourIndex, startMinuteIndex, startPeriodIndex } =
    resolveClock({ format, initialHour, initialMinute, minuteStep });

  const wheel = resolveWheel({
    curvature,
    glide,
    itemHeight: itemHeightProp,
    momentum,
    visibleItems,
  });

  const [hourIndex, setHourIndex] = useState(startHourIndex);
  const [minuteIndex, setMinuteIndex] = useState(startMinuteIndex);
  const [periodIndex, setPeriodIndex] = useState(startPeriodIndex);

  const hour = hours[hourIndex] ?? "";
  const minute = minutes[minuteIndex] ?? "";
  const period = is12h ? ` ${PERIODS[periodIndex] ?? ""}` : "";
  const { itemHeight } = wheel;
  const fogHeight = Math.round(itemHeight * wheel.visibleItems * FOG_RATIO);

  const context = useMemo(
    () => ({
      accent,
      fog,
      fogHeight,
      hour,
      hours,
      is12h,
      itemHeight,
      minute,
      minutes,
      period,
      setHourIndex,
      setMinuteIndex,
      setPeriodIndex,
      startHourIndex,
      startMinuteIndex,
      startPeriodIndex,
      textColor,
      title,
      wheel,
    }),
    [
      accent,
      fog,
      fogHeight,
      hour,
      hours,
      is12h,
      itemHeight,
      minute,
      minutes,
      period,
      setHourIndex,
      setMinuteIndex,
      setPeriodIndex,
      startHourIndex,
      startMinuteIndex,
      startPeriodIndex,
      textColor,
      title,
      wheel,
    ],
  );

  return (
    <div
      {...props}
      data-slot="drum-picker"
      className={cn(
        "w-[360px] rounded-[34px] border border-black/20 px-6 pb-6 pt-4 shadow-[inset_0_2px_1px_white,inset_0_-6px_4px_#0002,0_2px_2px_#0004,0_18px_26px_-8px_#29292055] select-none",
        className,
      )}
      style={{ backgroundColor: surface, color: textColor, ...style }}
    >
      <DrumPickerContext value={context}>
        {children ?? (
          <>
            <DrumPickerHeader />
            <DrumPickerWheels />
          </>
        )}
        {hint ? (
          <p className="mt-4 text-center text-[11px]" style={{ color: tint(textColor, 30) }}>
            {hint}
          </p>
        ) : null}
      </DrumPickerContext>
    </div>
  );
};

export const DrumPickerHeader = ({ className, children, ...props }: ComponentProps<"div">) => {
  const { title, accent, hour, minute, period } = useDrumPicker();

  return (
    <div
      {...props}
      data-slot="drum-picker-header"
      className={cn(
        "mb-3 flex items-center justify-between px-2 font-mono text-sm font-bold",
        className,
      )}
    >
      {children ?? (
        <>
          <span className="flex items-center gap-2">
            <span
              className="size-2 rounded-full"
              style={{ background: accent, boxShadow: `0 0 6px ${accent}` }}
            />
            {title}
          </span>
          <output>
            {hour}:{minute}
            {period}
          </output>
        </>
      )}
    </div>
  );
};

export const DrumPickerWheels = ({
  className,
  style,
  ...props
}: Omit<ComponentProps<"div">, "children">) => {
  const {
    textColor,
    accent,
    itemHeight,
    hours,
    startHourIndex,
    setHourIndex,
    minutes,
    startMinuteIndex,
    setMinuteIndex,
    is12h,
    startPeriodIndex,
    setPeriodIndex,
    wheel,
    fog,
    fogHeight,
  } = useDrumPicker();

  return (
    <div
      {...props}
      data-slot="drum-picker-wheels"
      className={cn(
        "relative overflow-hidden rounded-[18px] border border-black/35 shadow-[inset_0_5px_8px_#0003,0_2px_0_#fff9]",
        className,
      )}
      style={{ backgroundColor: tint(textColor, 6), ...style }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 border-y-2"
        style={{ backgroundColor: tint(accent, 12), borderColor: accent, height: itemHeight + 6 }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-2 w-3"
        style={{
          background: `repeating-linear-gradient(0deg,transparent 0 6px,${tint(textColor, 45)} 6px 7px)`,
        }}
      />
      <div className="flex items-stretch justify-center gap-3 font-mono font-bold">
        <Wheel
          items={hours}
          initialIndex={startHourIndex}
          onChange={setHourIndex}
          width="w-16"
          align="center"
          color={textColor}
          {...wheel}
        />
        <Wheel
          items={minutes}
          initialIndex={startMinuteIndex}
          onChange={setMinuteIndex}
          width="w-16"
          align="center"
          color={textColor}
          {...wheel}
        />
        {is12h ? (
          <Wheel
            items={PERIODS}
            initialIndex={startPeriodIndex}
            onChange={setPeriodIndex}
            width="w-16"
            align="center"
            color={textColor}
            {...wheel}
          />
        ) : null}
      </div>
      {fog && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(#0004,transparent ${fogHeight}px,transparent calc(100% - ${fogHeight}px),#0004)`,
          }}
        />
      )}
    </div>
  );
};
