"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { Button } from "@base-ui/react/button";
import { cn } from "cn";
import { motion, useTransform } from "motion/react";

import { HalftoneField } from "./halftone-field";
import type { HalftoneFieldProps } from "./halftone-field";
import { createRippleGrid } from "./ripple-grid";
import { bridgePath, tuftPath } from "./seam";
import type { Seam } from "./seam";
import { useTear } from "./use-tear";

export { HalftoneField } from "./halftone-field";

export type { HalftoneFieldProps } from "./halftone-field";

const noop = () => null;

const MONO = "[font-family:'Space_Mono',ui-monospace,Menlo,monospace]";

const HOLES = {
  art: "[mask-image:radial-gradient(circle_at_50%_100%,transparent_1.7px,#000_2.2px)] [mask-size:10px_100%] [mask-repeat:round_no-repeat] @[600px]:[mask-image:radial-gradient(circle_at_100%_50%,transparent_1.7px,#000_2.2px)] @[600px]:[mask-size:100%_10px] @[600px]:[mask-repeat:no-repeat_round]",
  stub: "[mask-image:radial-gradient(circle_at_50%_0%,transparent_1.7px,#000_2.2px)] [mask-size:10px_100%] [mask-repeat:round_no-repeat] @[600px]:[mask-image:radial-gradient(circle_at_0%_50%,transparent_1.7px,#000_2.2px)] @[600px]:[mask-size:100%_10px] @[600px]:[mask-repeat:no-repeat_round]",
};

const SHADOW = "pointer-events-none absolute shadow-[0_30px_80px_rgb(0_0_0/0.8)]";

export interface TicketRow {
  label: string;
  value: string;
}

const DEFAULT_TITLE = ["Symmetry", "Breaking"];

const DEFAULT_DETAILS: readonly (readonly TicketRow[])[] = [
  [
    { label: "Type", value: "General admission" },
    { label: "Access", value: "All zones" },
  ],
  [
    { label: "Date", value: "12.11.2024" },
    { label: "Venue", value: "Boiler Sector B" },
    { label: "City", value: "Berlin" },
  ],
];

const DEFAULT_LINEUP: readonly TicketRow[] = [
  { label: "Act 01", value: "Vela Nocte" },
  { label: "Act 02", value: "Sorin Kawade" },
];

/** Label and value rows set the way the ticket prints them. */
export const HalftoneTicketRows = ({
  rows,
  className,
  ...props
}: Omit<ComponentProps<"dl">, "children"> & { rows: readonly TicketRow[] }) => (
  <dl
    data-slot="halftone-ticket-rows"
    className={cn("grid gap-y-1.5 uppercase", className)}
    {...props}
  >
    {rows.map((row) => (
      <div key={row.label} className="grid grid-cols-[70px_20px_1fr]">
        <dt className="truncate opacity-60">{row.label}</dt>
        <span aria-hidden className="opacity-40">
          {">"}
        </span>
        <dd className="truncate opacity-90">{row.value}</dd>
      </div>
    ))}
  </dl>
);

const useSeam = () => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [seam, setSeam] = useState<Seam>({ length: 380, stacked: false });

  useEffect(() => {
    const body = bodyRef.current;
    const group = body?.parentElement;

    if (!body || !group) {
      return noop;
    }

    const observer = new ResizeObserver(() => {
      const stacked = body.offsetWidth === group.offsetWidth;
      setSeam({ length: stacked ? body.offsetWidth : body.offsetHeight, stacked });
    });

    observer.observe(group);

    return () => {
      observer.disconnect();
    };
  }, []);

  return { bodyRef, seam };
};

export interface HalftoneTicketProps extends Omit<HalftoneFieldProps, "grid"> {
  /** Lines of the event name, stepped across the art. */
  title?: readonly string[];
  kicker?: string;
  /** Groups of rows at the top of the stub. */
  details?: readonly (readonly TicketRow[])[];
  lineup?: readonly TicketRow[];
  edition?: string;
  serial?: string;
  note?: string;
  /** Repeated across the divider. */
  dividerGlyph?: string;
  surface?: string;
  radius?: number;
  /** Pixels of pull before the stub comes off. */
  resistance?: number;
  /** Seconds until a fresh stub arrives; 0 leaves the ticket torn. */
  resetAfter?: number;
  /** How strongly each snapping fibre shakes the halftone. */
  shock?: number;
  torn?: boolean;
  defaultTorn?: boolean;
  onTornChange?: (torn: boolean) => void;
  tearLabel?: string;
  /** Replaces the printed stub. */
  children?: ReactNode;
}

type PrintProps = Pick<
  HalftoneTicketProps,
  "details" | "dividerGlyph" | "edition" | "lineup" | "note" | "serial"
> & { title: readonly string[] };

const TicketPrint = ({
  title,
  details = DEFAULT_DETAILS,
  lineup = DEFAULT_LINEUP,
  edition = "Vol. 04",
  serial = "0029384-A",
  note = "Valid on entry only",
  dividerGlyph = "L",
}: PrintProps) => (
  <>
    <div className="flex flex-col gap-5">
      {details.map((group) => (
        <HalftoneTicketRows key={group[0]?.label} rows={group} />
      ))}
    </div>
    <div
      aria-hidden
      className="my-5 overflow-hidden text-[11.2px] leading-none tracking-[1px] whitespace-nowrap opacity-20"
    >
      {dividerGlyph.repeat(80)}
    </div>
    <HalftoneTicketRows rows={lineup} />
    <div className="mt-auto border-t border-current/15 pt-4 text-[10.4px] uppercase">
      <p className="mb-1 flex items-center gap-2 whitespace-nowrap">
        {title.length > 0 ? (
          <>
            <span className="truncate">{title.join(" ")}</span>
            <span aria-hidden className="size-1 shrink-0 bg-current opacity-50" />
          </>
        ) : null}
        <span className="truncate">{edition}</span>
      </p>
      <p className="flex justify-between gap-4 whitespace-nowrap opacity-50">
        <span className="truncate">ID: {serial}</span>
        <span className="truncate">{note}</span>
      </p>
    </div>
  </>
);

export const HalftoneTicket = ({
  title = DEFAULT_TITLE,
  kicker = "Audiovisual",
  details,
  lineup,
  edition,
  serial,
  note,
  dividerGlyph,
  surface = "#2a2a2a",
  radius = 12,
  resistance = 150,
  resetAfter = 1.6,
  shock = 1,
  torn: tornProp,
  defaultTorn = false,
  onTornChange,
  tearLabel = "Tear off the stub",
  ink = "#e8e4dc",
  rows,
  dotSize,
  grain,
  density,
  flow,
  stir,
  clearing = 0.8,
  children,
  className,
  style,
  ...props
}: HalftoneTicketProps & Omit<ComponentProps<"div">, keyof HalftoneTicketProps>) => {
  const { bodyRef, seam } = useSeam();
  const grid = useMemo(() => createRippleGrid(), []);

  const tear = useTear({
    defaultTorn,
    onSnap: (along, force) => {
      grid.poke(seam.stacked ? along : 1, seam.stacked ? 1 : along, force * shock);
    },
    onTornChange,
    resetAfter,
    resistance,
    seam,
    torn: tornProp,
  });

  const readOpening = () => ({
    angle: tear.angle.get(),
    hinge: tear.hinge.get(),
    widest: tear.widest.get(),
  });

  const bridges = useTransform(() => bridgePath(seam, readOpening()));
  const bodyTufts = useTransform(() => tuftPath(seam, readOpening(), 1));
  const stubTufts = useTransform(() => tuftPath(seam, readOpening(), -1));
  const shift = useTransform(tear.lean, (share) => share * 7);
  const originAcross = useTransform(tear.hinge, (end) => (seam.stacked ? end : 0));
  const originAlong = useTransform(tear.hinge, (end) => (seam.stacked ? 0 : end));

  const fibre = `color-mix(in srgb, ${surface} 62%, ${ink})`;

  const frame: CSSProperties & Record<"--ticket-radius", string> = {
    "--ticket-radius": `${radius}px`,
    color: ink,
  };

  const stubMotion = {
    opacity: tear.opacity,
    originX: originAcross,
    originY: originAlong,
    rotate: tear.rotate,
    x: tear.x,
    y: tear.y,
  };

  return (
    <div
      data-slot="halftone-ticket"
      data-torn={tear.torn ? "" : undefined}
      className={cn(
        "@container relative w-full max-w-[800px] text-xs leading-[1.2] antialiased select-none",
        MONO,
        className,
      )}
      style={{ ...frame, ...style }}
      {...props}
    >
      <motion.div
        className="relative flex flex-col @[600px]:h-[380px] @[600px]:flex-row"
        style={seam.stacked ? { y: shift } : { x: shift }}
      >
        <div
          aria-hidden
          className={cn("h-[300px] w-full @[600px]:h-full @[600px]:w-[45%]", SHADOW)}
          style={{ borderRadius: radius }}
        />
        <motion.div
          aria-hidden
          className={cn(
            "top-[300px] right-0 bottom-0 left-0 @[600px]:top-0 @[600px]:left-[45%]",
            SHADOW,
          )}
          style={{ ...stubMotion, borderRadius: radius }}
        />
        <div
          ref={bodyRef}
          data-slot="halftone-ticket-art"
          className="relative h-[300px] w-full shrink-0 @[600px]:h-full @[600px]:w-[45%]"
        >
          <div
            className={cn(
              "absolute inset-0 overflow-hidden rounded-t-(--ticket-radius) @[600px]:rounded-tr-none @[600px]:rounded-bl-(--ticket-radius)",
              HOLES.art,
            )}
            style={{ backgroundColor: surface }}
          >
            <HalftoneField
              ink={ink}
              rows={rows}
              dotSize={dotSize}
              grain={grain}
              density={density}
              flow={flow}
              stir={stir}
              clearing={title.length > 0 || kicker ? clearing : 0}
              grid={grid}
            />
            <div className="pointer-events-none absolute top-6 right-0 left-6 text-[11.2px] leading-[1.4] tracking-[0.95em] uppercase">
              <h3 className="opacity-90">
                {title.map((line, index) => (
                  <span
                    key={line}
                    className="block truncate"
                    style={{ paddingLeft: (index % 2) * 24 }}
                  >
                    {line}
                  </span>
                ))}
              </h3>
              <p className="mt-2 truncate pl-2 text-[9.6px] opacity-60">{kicker}</p>
            </div>
          </div>
          <svg
            aria-hidden
            className="pointer-events-none absolute top-full left-0 size-px overflow-visible @[600px]:top-0 @[600px]:left-full"
          >
            <motion.path d={bodyTufts} fill={fibre} />
          </svg>
        </div>

        <motion.div
          {...tear.handlers}
          data-slot="halftone-ticket-stub"
          aria-hidden={tear.torn || undefined}
          className="relative min-h-[330px] min-w-0 flex-1 cursor-grab touch-none active:cursor-grabbing"
          style={{ ...stubMotion, pointerEvents: tear.torn ? "none" : "auto" }}
        >
          <div
            className={cn(
              "absolute inset-0 flex flex-col overflow-hidden rounded-b-(--ticket-radius) px-6 pt-8 pb-6 @[600px]:rounded-tr-(--ticket-radius) @[600px]:rounded-bl-none",
              HOLES.stub,
            )}
            style={{ backgroundColor: surface }}
          >
            {children ?? (
              <TicketPrint
                details={details}
                dividerGlyph={dividerGlyph}
                edition={edition}
                lineup={lineup}
                note={note}
                serial={serial}
                title={title}
              />
            )}
          </div>
          <svg
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 size-px overflow-visible"
          >
            <motion.path d={stubTufts} fill={fibre} />
          </svg>
        </motion.div>

        <svg
          aria-hidden
          className="pointer-events-none absolute top-[300px] left-0 size-px overflow-visible @[600px]:top-0 @[600px]:left-[45%]"
        >
          <motion.path d={bridges} fill={surface} />
        </svg>

        <Button
          {...tear.handlers}
          data-slot="halftone-ticket-tear"
          aria-label={tearLabel}
          disabled={tear.torn}
          focusableWhenDisabled
          onClick={tear.handleTear}
          className="absolute top-[290px] left-0 h-5 w-full cursor-grab touch-none rounded-sm outline-current focus-visible:outline-2 active:cursor-grabbing data-disabled:cursor-default @[600px]:top-0 @[600px]:left-[45%] @[600px]:-ml-2.5 @[600px]:h-full @[600px]:w-5"
        />
      </motion.div>
      <output className="sr-only">{tear.torn ? "Stub torn off" : ""}</output>
    </div>
  );
};
