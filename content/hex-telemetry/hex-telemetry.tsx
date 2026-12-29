"use client";

import type { ComponentProps, CSSProperties } from "react";
import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";

import { HexRegister } from "./hex-register";
import { ParameterPanel, SectionLabel } from "./parameter-panel";
import { clamp } from "./telemetry-state";
import type { TelemetryState } from "./telemetry-state";
import { Trace } from "./trace";
import { CLIP, PARAMETER_COUNT } from "./trainer";
import type { Reading, Trainer } from "./trainer";
import { useTelemetry } from "./use-telemetry";
import type { Geometry, TelemetryOptions } from "./use-telemetry";

export type { Hyperparameters, Reading, Schedule } from "./trainer";

const lossOf = (reading: Reading) => reading.loss;
const accuracyOf = (reading: Reading) => reading.accuracy;
const formatLoss = (value: number) => value.toFixed(3);
const formatAccuracy = (value: number) => `${(value * 100).toFixed(1)}%`;
const hexStep = (step: number) => `0x${step.toString(16).toUpperCase().padStart(4, "0")}`;

interface TelemetryStyle extends CSSProperties {
  [key: `--${string}`]: string | undefined;
}

const average = (trainer: Trainer, from: number, to: number) => {
  let sum = 0;
  let count = 0;

  for (let step = from; step <= to; step += 1) {
    const reading = trainer.read(step);

    if (reading !== undefined) {
      sum += reading.loss;
      count += 1;
    }
  }

  return count === 0 ? 0 : sum / count;
};

const logFor = (trainer: Trainer, reading: Reading, held: boolean) => {
  const recent = held ? [0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const flags = new Set(recent.map((back) => trainer.read(reading.step - back)?.flag));

  if (flags.has("NEW")) {
    return `Shard ${String(reading.shard).padStart(2, "0")} loaded`;
  }

  if (flags.has("CLP")) {
    return `Gradient clipped at ${CLIP.toFixed(2)}`;
  }

  if (held && reading.flag === "BST") {
    return "Best loss on this shard";
  }

  const change =
    average(trainer, reading.step - 9, reading.step) -
    average(trainer, reading.step - 24, reading.step - 10);

  if (Math.abs(change) < 0.012) {
    return "Loss holding";
  }

  return change > 0 ? "Loss rising" : "Optimizer converging";
};

const statusFor = ({ cursor, live, shownList, source }: TelemetryState) => {
  if (cursor !== null) {
    return source === "curve" ? "SCRUB" : "HOLD";
  }

  return live - shownList > 2 ? "CATCH_UP" : "RUNNING";
};

interface LeadProps {
  geometry: Geometry;
  loss: number;
  rows: number;
  state: TelemetryState;
  window: number;
}

const Lead = ({ geometry, loss, rows, state, window }: LeadProps) => {
  const row = clamp((state.cursor ?? state.live) - state.shownList + rows - 1, 0, rows - 1);
  const across = ((state.cursor ?? state.live) - state.shownHead + window - 1) / (window - 1);
  const startY = geometry.registerTop + (row + 0.5) * geometry.rowHeight;
  const endX = geometry.curveLeft + clamp(across, 0, 1) * geometry.curveWidth;
  const endY = geometry.curveTop + clamp(1 - loss / state.top, 0, 1) * geometry.curveHeight;
  const bend = geometry.registerRight + 0.5;

  return (
    <svg
      aria-hidden="true"
      data-slot="hex-telemetry-lead"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <motion.path
        d={`M ${bend - geometry.rowHeight * 0.35} ${startY} H ${bend} V ${endY} H ${endX}`}
        fill="none"
        stroke="var(--ht-ink)"
        strokeOpacity={0.6}
        initial={{ opacity: 0, pathLength: 0 }}
        animate={{ opacity: 1, pathLength: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
      />
    </svg>
  );
};

const Readouts = ({ reading }: { reading: Reading }) => (
  <dl
    data-slot="hex-telemetry-readouts"
    className="grid shrink-0 grid-cols-4 border-t border-(--ht-line)"
  >
    {[
      ["STEP", String(reading.step)],
      ["GRAD", reading.gradient.toFixed(3)],
      ["RATE", reading.rate.toFixed(4)],
      ["SHARD", String(reading.shard).padStart(2, "0")],
    ].map(([label, value]) => (
      <div
        key={label}
        className="flex flex-col gap-[0.3em] border-r border-(--ht-line) px-[1.45em] py-[0.7em] last:border-r-0 max-sm:px-[0.8em]"
      >
        <dt className="text-(--ht-dim)">{label}</dt>
        <dd className="text-(--ht-ink)">{value}</dd>
      </div>
    ))}
  </dl>
);

const HeaderItem = ({ label, value }: { label: string; value: string }) => (
  <span className="whitespace-nowrap">
    <span className="mr-[0.73em] text-(--ht-dim)">{label}</span>
    <span className="text-(--ht-ink) normal-case">{value}</span>
  </span>
);

interface HeaderProps {
  compact: boolean;
  name: string;
  state: TelemetryState;
}

const Header = ({ compact, name, state }: HeaderProps) => {
  const status = statusFor(state);

  return (
    <div
      data-slot="hex-telemetry-header"
      className="flex h-[2.73em] items-center justify-between gap-[1.5em] border-b border-(--ht-line) px-[1.45em] tracking-[0.09em] uppercase"
    >
      <span className="flex gap-[2.2em]">
        {!compact && <HeaderItem label="SYS" value={name} />}
        <span className="whitespace-nowrap text-(--ht-ink)">
          <span
            aria-hidden="true"
            className={cn(
              "mr-[0.73em] inline-block w-[1ch] text-(--ht-dim)",
              status === "RUNNING" &&
                "animate-[pulse_1s_linear_infinite] motion-reduce:animate-none",
            )}
          >
            {state.cursor === null ? "►" : "■"}
          </span>
          {status}
        </span>
      </span>
      <span className="flex gap-[2.2em]">
        <HeaderItem
          label="LAG"
          value={String(state.live - (state.cursor ?? Math.round(state.shownList))).padStart(
            3,
            "0",
          )}
        />
        <HeaderItem label="LIVE" value={hexStep(state.live)} />
      </span>
    </div>
  );
};

const Footer = ({ compact, log, seed }: { compact: boolean; log: string; seed: number }) => (
  <div
    data-slot="hex-telemetry-footer"
    className="flex items-center justify-between gap-[1.5em] border-t border-(--ht-line) px-[1.45em] py-[0.73em] text-(--ht-dim) uppercase"
  >
    <span className="truncate">LOG_OUT: {log}</span>
    {!compact && (
      <span className="flex gap-[1.45em] whitespace-nowrap">
        <span>Params {PARAMETER_COUNT}</span>
        <span>Seed {String(seed).padStart(3, "0")}</span>
      </span>
    )}
  </div>
);

export interface HexTelemetryProps extends TelemetryOptions {
  /** Panel color behind the readout. */
  background?: string;
  /** The one color everything is drawn in. */
  ink?: string;
  /** Draw a lead from the held row to its point on the loss curve. */
  lead?: boolean;
  /** Name in the header. */
  name?: string;
}

export const HexTelemetry = ({
  background = "#030303",
  className,
  defaultParameters,
  ink = "#ffffff",
  lead = true,
  name = "NEURAL_ENG",
  onHold,
  rows: wantedRows,
  seed,
  shardEvery,
  stepsPerSecond,
  style,
  tour,
  window,
  ...props
}: HexTelemetryProps & Omit<ComponentProps<"div">, keyof HexTelemetryProps>) => {
  const {
    drop,
    engage,
    geometry,
    grab,
    hold,
    parameters,
    refs,
    rows,
    setParameters,
    span,
    state,
    steer,
    trainer,
  } = useTelemetry({
    defaultParameters,
    onHold,
    rows: wantedRows,
    seed,
    shardEvery,
    stepsPerSecond,
    tour,
    window,
  });

  const { compact } = geometry;
  const { cursor } = state;
  const reading = trainer.read(cursor ?? Math.round(state.shownHead));

  const theme: TelemetryStyle = {
    "--ht-dim": `color-mix(in oklab, ${ink} 46%, ${background})`,
    "--ht-ground": background,
    "--ht-ink": ink,
    "--ht-line": `color-mix(in oklab, ${ink} 15%, ${background})`,
    "--ht-text": `color-mix(in oklab, ${ink} 74%, ${background})`,
    ...style,
  };

  const trace = {
    cursor,
    head: state.head,
    onGrab: grab,
    onScrub: (step: number) => {
      hold(step, "curve");
    },
    onSteer: steer,
    position: state.shownHead,
    read: trainer.read,
    window: span,
  };

  return (
    <div
      data-slot="hex-telemetry"
      {...props}
      ref={refs.root}
      style={theme}
      onPointerDownCapture={engage}
      onPointerMoveCapture={engage}
      onKeyDownCapture={engage}
      onBlur={(event) => {
        if (state.source === "keys" && !event.currentTarget.contains(event.relatedTarget)) {
          drop();
        }
      }}
      className={cn(
        "flex w-full flex-col border border-(--ht-line) bg-(--ht-ground) font-['Courier_New',Courier,ui-monospace,monospace] text-[11px] leading-[1.25] text-(--ht-text) tabular-nums shadow-[0_1.8em_4.5em_rgb(0_0_0/0.8)] select-none",
        className,
      )}
    >
      <Header compact={compact} name={name} state={state} />
      <div
        ref={refs.body}
        className={cn("relative", compact ? "flex flex-col" : "grid grid-cols-[25.45em_1fr]")}
      >
        <HexRegister
          ref={refs.register}
          className={compact ? "border-b border-(--ht-line)" : "border-r border-(--ht-line)"}
          cursor={cursor}
          live={state.live}
          oldest={state.oldest}
          onBlur={() => {
            if (state.source === "keys") {
              drop();
            }
          }}
          onPick={(step) => {
            hold(step, "row");
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse" && state.source === "row") {
              drop();
            }
          }}
          onSteer={steer}
          position={state.shownList}
          read={trainer.read}
          rows={rows}
          snap={state.source === "curve"}
        />
        <div className={cn("flex min-w-0", compact ? "flex-col-reverse" : "flex-col")}>
          <ParameterPanel parameters={parameters} onChange={setParameters} />
          <div className={cn("flex grow flex-col", compact && "border-b border-(--ht-line)")}>
            <SectionLabel>
              <span>Performance</span>
              <span>FLT.32</span>
            </SectionLabel>
            <div
              data-slot="hex-telemetry-curves"
              className={cn(
                "grid grow grid-cols-2",
                compact ? "gap-[0.8em] p-[0.8em]" : "gap-[1.45em] p-[1.45em]",
              )}
            >
              <Trace
                {...trace}
                bottom={0}
                boxRef={refs.curve}
                format={formatLoss}
                label="LOSS_FUNC"
                pick={lossOf}
                top={state.top}
              />
              <Trace
                {...trace}
                bottom={0.25}
                format={formatAccuracy}
                label="ACCURACY"
                pick={accuracyOf}
                top={1.25}
              />
            </div>
            {reading !== undefined && <Readouts reading={reading} />}
          </div>
        </div>
        <AnimatePresence>
          {lead && !compact && cursor !== null && reading !== undefined && (
            <Lead
              key="lead"
              geometry={geometry}
              loss={reading.loss}
              rows={rows}
              state={state}
              window={span}
            />
          )}
        </AnimatePresence>
      </div>
      <Footer
        compact={compact}
        log={reading === undefined ? "" : logFor(trainer, reading, cursor !== null)}
        seed={trainer.seed}
      />
    </div>
  );
};
