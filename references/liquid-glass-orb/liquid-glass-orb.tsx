"use client";

import { createContext, use, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps, KeyboardEvent, PointerEvent } from "react";
import { Button } from "@base-ui/react/button";
import { cn } from "cn";
import { motion, useMotionValue, useReducedMotion } from "motion/react";
import type { MotionValue } from "motion/react";
import { createOrbEngine } from "./orb-engine";
import type { OrbEngine, OrbPhase, OrbSettings } from "./orb-engine";

export type { OrbPhase } from "./orb-engine";

type OrbOptions = Partial<Omit<OrbSettings, "calm">>;

interface OrbContextValue {
  settings: OrbSettings;
  phase: OrbPhase;
  setPhase: (phase: OrbPhase) => void;
  tension: MotionValue<string>;
  vorticity: MotionValue<string>;
}

const OrbContext = createContext<OrbContextValue | null>(null);

const useOrb = () => {
  const value = use(OrbContext);

  if (value === null) {
    throw new Error("LiquidGlassOrb parts must be rendered inside <LiquidGlassOrb>");
  }

  return value;
};

const CORNERS = [
  "-top-px -left-px rounded-tl-xl border-t border-l",
  "-top-px -right-px rounded-tr-xl border-t border-r",
  "-bottom-px -left-px rounded-bl-xl border-b border-l",
  "-right-px -bottom-px rounded-br-xl border-r border-b",
];

const NUDGES = new Map([
  ["ArrowDown", { x: 0, y: -0.14 }],
  ["ArrowLeft", { x: -0.14, y: 0 }],
  ["ArrowRight", { x: 0.14, y: 0 }],
  ["ArrowUp", { x: 0, y: 0.14 }],
]);

const isPressKey = (key: string) => key === " " || key === "Enter";

export const LiquidGlassOrb = ({
  tension = 0.84,
  viscosity = 0.3,
  softness = 1,
  ripple = 1,
  refraction = 1.52,
  dispersion = 0.42,
  hue = 0,
  iridescence = 1,
  shadow = 0.5,
  speed = 1,
  autoPlay = true,
  className,
  children,
  ...props
}: OrbOptions & Omit<ComponentProps<"div">, keyof OrbOptions>) => {
  const calm = useReducedMotion() === true;
  const [phase, setPhase] = useState<OrbPhase>("idle");
  const tensionText = useMotionValue(tension.toFixed(2));
  const vorticityText = useMotionValue("0.025");

  const value = useMemo(
    () => ({
      phase,
      setPhase,
      settings: {
        autoPlay,
        calm,
        dispersion,
        hue,
        iridescence,
        refraction,
        ripple,
        shadow,
        softness,
        speed,
        tension,
        viscosity,
      },
      tension: tensionText,
      vorticity: vorticityText,
    }),
    [
      autoPlay,
      calm,
      dispersion,
      hue,
      iridescence,
      phase,
      refraction,
      ripple,
      shadow,
      softness,
      speed,
      tension,
      tensionText,
      viscosity,
      vorticityText,
    ],
  );

  return (
    <OrbContext value={value}>
      <div
        data-slot="liquid-glass-orb"
        data-phase={phase}
        className={cn(
          "relative flex h-[600px] w-[480px] max-w-full flex-col rounded-xl border border-black/6 bg-white/40 font-[JetBrains_Mono,SF_Mono,ui-monospace,Consolas,monospace] text-[#6b6b78] shadow-[0_20px_40px_rgb(0_0_0/0.02),0_1px_3px_rgb(0_0_0/0.01),inset_0_1px_0_rgb(255_255_255/0.8)]",
          className,
        )}
        {...props}
      >
        {CORNERS.map((corner) => (
          <span
            key={corner}
            aria-hidden
            className={cn("pointer-events-none absolute size-3 border-black/20", corner)}
          />
        ))}
        {children ?? (
          <>
            <LiquidGlassOrbHeader />
            <LiquidGlassOrbStage />
            <LiquidGlassOrbReadouts />
          </>
        )}
      </div>
    </OrbContext>
  );
};

interface HeaderProps {
  status?: string;
  specimen?: string;
}

export const LiquidGlassOrbHeader = ({
  status = "SYS.ACTIVE",
  specimen = "OBJ.001_LIQUID_GLASS",
  className,
  ...props
}: HeaderProps & Omit<ComponentProps<"div">, keyof HeaderProps>) => {
  const { settings } = useOrb();

  return (
    <div
      data-slot="liquid-glass-orb-header"
      className={cn(
        "flex h-[46px] shrink-0 items-center justify-between gap-4 border-b border-black/6 px-5 text-[10px] tracking-[0.08em] whitespace-nowrap uppercase",
        className,
      )}
      {...props}
    >
      <span className="flex min-w-0 gap-4">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-1.5 animate-pulse rounded-full bg-[#4caf50] shadow-[0_0_8px_#4caf50] motion-reduce:animate-none"
          />
          {status}
        </span>
        <span className="truncate">{specimen}</span>
      </span>
      <span className="text-[#757587] max-[460px]:hidden">
        {`Dispersion_model: C_${settings.dispersion.toFixed(2)}`}
      </span>
    </div>
  );
};

export const LiquidGlassOrbStage = ({
  "aria-label": label = "Liquid glass specimen. Arrow keys aim, hold Space to press.",
  className,
  ...props
}: ComponentProps<typeof Button>) => {
  const { phase, setPhase, settings, tension, vorticity } = useOrb();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<OrbEngine>(null);
  const settingsRef = useRef(settings);
  const [supported, setSupported] = useState(true);
  const probeX = useMotionValue(0);
  const probeY = useMotionValue(0);
  const probeScale = useMotionValue(1);
  const probeOpacity = useMotionValue(0);
  const bodyX = useMotionValue(0);
  const bodyY = useMotionValue(0);
  const bodyScaleX = useMotionValue(1);
  const bodyScaleY = useMotionValue(1);

  useEffect(() => {
    settingsRef.current = settings;
    engineRef.current?.configure(settings);
  }, [settings]);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (canvas === null) {
      return () => null;
    }

    const engine = createOrbEngine(canvas, settingsRef.current, {
      onBody: (reading, unit) => {
        bodyX.set(reading.offsetX * unit);
        bodyY.set(-reading.offsetY * unit);
        bodyScaleX.set(1 + reading.stretchA + reading.flatten);
        bodyScaleY.set(1 - reading.stretchA + reading.flatten);
      },
      onPhase: setPhase,
      onProbe: (x, y, visible, pressed) => {
        probeX.set(x);
        probeY.set(y);
        probeOpacity.set(visible ? 1 : 0);
        probeScale.set(pressed ? 0.6 : 1);
      },
      onReading: (reading) => {
        tension.set(reading.tension.toFixed(2));
        vorticity.set(reading.vorticity.toFixed(3));
      },
    });

    engineRef.current = engine;
    setSupported(engine.supported);

    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, [
    bodyScaleX,
    bodyScaleY,
    bodyX,
    bodyY,
    probeOpacity,
    probeScale,
    probeX,
    probeY,
    setPhase,
    tension,
    vorticity,
  ]);

  const track = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const zoom = box.width / event.currentTarget.offsetWidth;
    engineRef.current?.moveTo(
      (event.clientX - box.left - box.width / 2) / zoom,
      (event.clientY - box.top - box.height / 2) / zoom,
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const nudge = NUDGES.get(event.key);

    if (nudge) {
      event.preventDefault();
      engineRef.current?.nudge(nudge.x, nudge.y);
    } else if (isPressKey(event.key) && !event.repeat) {
      engineRef.current?.press();
    }
  };

  return (
    <Button
      data-slot="liquid-glass-orb-stage"
      aria-label={label}
      className={cn(
        "@container-size relative block min-h-0 flex-1 cursor-crosshair touch-none overflow-hidden outline-none select-none focus-visible:ring-1 focus-visible:ring-black/50 focus-visible:ring-inset",
        className,
      )}
      {...props}
      onPointerDown={(event) => {
        track(event);

        if (engineRef.current?.press() === true) {
          event.currentTarget.setPointerCapture(event.pointerId);
        }
      }}
      onPointerMove={track}
      onPointerUp={() => engineRef.current?.release()}
      onPointerCancel={() => engineRef.current?.release()}
      onPointerLeave={() => {
        engineRef.current?.release();
        engineRef.current?.leave();
      }}
      onKeyDown={onKeyDown}
      onKeyUp={(event) => {
        if (isPressKey(event.key)) {
          engineRef.current?.release();
        }
      }}
      onBlur={() => {
        engineRef.current?.release();
        engineRef.current?.leave();
      }}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 size-[min(65cqh,81.25cqw)] -translate-1/2 rounded-full border border-dashed transition-[scale,border-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
          phase === "idle" ? "border-black/10" : "scale-95 border-black/20",
        )}
      />
      <canvas
        ref={canvasRef}
        aria-hidden
        className={cn("pointer-events-none absolute inset-0 size-full", !supported && "invisible")}
      />
      {supported ? null : (
        <span className="absolute inset-0 grid place-items-center">
          <motion.span
            className="size-[min(60cqh,75cqw)] rounded-full bg-[radial-gradient(circle_at_60%_32%,#fff_0,#fff0_22%),radial-gradient(circle,#fdf6c4_0,#fbd0dc_30%,#dcb8ff_50%,#a5f3ff_62%,#fff59a_67%,#ff7be0_72%,#7ae8ff_80%,#c8ffe6_100%)]"
            style={{ scaleX: bodyScaleX, scaleY: bodyScaleY, x: bodyX, y: bodyY }}
          />
        </span>
      )}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 -mt-3 -ml-3 size-6"
        style={{ opacity: probeOpacity, x: probeX, y: probeY }}
      >
        <motion.span
          className="absolute inset-0 rounded-full border border-black/55 bg-white/15"
          style={{ scale: probeScale }}
        />
        <span className="absolute top-1/2 left-1/2 size-0.5 -translate-1/2 rounded-full bg-black/80" />
      </motion.span>
    </Button>
  );
};

const PHASE_LABELS = {
  contact: "CONTACT",
  idle: "AWAITING_INPUT",
  probe: "SELF_TEST",
  settling: "SETTLING",
  tracking: "TRACKING",
} as const satisfies Record<OrbPhase, string>;

interface ReadoutProps extends ComponentProps<"div"> {
  label: string;
}

const Readout = ({ label, className, children, ...props }: ReadoutProps) => (
  <div
    data-slot="liquid-glass-orb-readout"
    className={cn("flex flex-col gap-1", className)}
    {...props}
  >
    <dt className="text-[#757587]">{label}</dt>
    <dd className="font-semibold text-black tabular-nums">{children}</dd>
  </div>
);

interface ReadoutsProps {
  phaseLabels?: Record<OrbPhase, string>;
}

export const LiquidGlassOrbReadouts = ({
  phaseLabels = PHASE_LABELS,
  className,
  ...props
}: ReadoutsProps & Omit<ComponentProps<"dl">, keyof ReadoutsProps>) => {
  const { phase, settings, tension, vorticity } = useOrb();

  return (
    <dl
      data-slot="liquid-glass-orb-readouts"
      className={cn(
        "flex shrink-0 justify-between gap-3 border-t border-black/6 px-5 py-4 text-[9px] leading-3 tracking-[0.05em]",
        className,
      )}
      {...props}
    >
      <Readout label="TENSION">
        <motion.span>{tension}</motion.span>
      </Readout>
      <Readout label="REFRACTION_IDX">{settings.refraction.toFixed(2)}</Readout>
      <Readout label="VORTICITY">
        <motion.span>{vorticity}</motion.span>
      </Readout>
      <Readout label="INTERACTION" className="w-[82px] text-right">
        <span className={phase === "idle" ? "text-[#757587]" : undefined}>
          {phaseLabels[phase]}
        </span>
      </Readout>
    </dl>
  );
};
