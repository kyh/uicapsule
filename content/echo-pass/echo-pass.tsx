"use client";

import { useId, useRef } from "react";
import type { ComponentProps, CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { Button } from "@base-ui/react/button";
import { motion, MotionConfig } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { EchoType } from "./echo-type";
import type { EchoSettings } from "./echo-type";
import { PassBack, PassFront } from "./pass-faces";
import type { PassCopy } from "./pass-faces";
import { Reader } from "./reader";
import { PASS } from "./stage-layout";
import { useEchoPass } from "./use-echo-pass";
import type { EchoPassOptions } from "./use-echo-pass";

const FONT_SHEET =
  "https://fonts.googleapis.com/css2?family=Italianno&family=Syne:wght@700;800&display=swap";

const DRAG_FROM = 6;

const DEFAULT_COPY: PassCopy = {
  backNote:
    "Property of the dualism chamber. Not transferable. If this pass is found, say its name out loud and wait for the answer.",
  body: "Digital addiction requires systemic intervention. This ticket grants entry to the dualism chamber. Total isolation protocol in effect. No devices allowed beyond this point. Observe the silence.",
  code: "8902 1104 2293",
  details: ["Design by AI", "Generation #492", "Valid for one"],
  heading: "Access",
  image:
    "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000&auto=format&fit=crop",
  numbers: ["01", "86"],
  stub: "System Failure Protocol // Admit One",
  title: ["ECHO", "SYS"],
};

interface StrapProps {
  path: MotionValue<string>;
  text: string;
  unit: number;
}

const Strap = ({ path, text, unit }: StrapProps) => {
  const id = useId();

  return (
    <>
      <motion.path
        id={id}
        d={path}
        fill="none"
        stroke="var(--echo-pass-accent)"
        strokeLinejoin="round"
        strokeWidth={26 * unit}
      />
      <text
        fill="white"
        fontSize={12 * unit}
        dominantBaseline="central"
        className="[font-family:Syne,ui-sans-serif,sans-serif] font-bold tracking-[0.16em] uppercase"
      >
        <textPath href={`#${id}`} startOffset={8 * unit}>
          {`${text} — `.repeat(8)}
        </textPath>
      </text>
    </>
  );
};

const Clasp = () => (
  <svg
    aria-hidden
    viewBox="-40 -30 80 80"
    className="pointer-events-none absolute -top-15 left-1/2 w-20 -translate-x-1/2 overflow-visible"
  >
    <rect x="-9" y="8" width="18" height="38" rx="8" fill="none" stroke="#8b8b8b" strokeWidth="5" />
    <rect
      x="-9"
      y="8"
      width="18"
      height="38"
      rx="8"
      fill="none"
      stroke="#d9d9d9"
      strokeWidth="1.5"
    />
    <rect x="-21" y="-18" width="42" height="32" rx="5" fill="#0b0b0b" stroke="#3a3a3a" />
    <circle cy="-2" r="4" fill="#2c2c2c" stroke="#5a5a5a" />
  </svg>
);

const Backdrop = () => (
  <svg
    aria-hidden
    viewBox="0 0 100 100"
    preserveAspectRatio="none"
    className="pointer-events-none absolute inset-0 size-full opacity-10"
    fill="none"
    stroke="white"
    strokeWidth="4"
  >
    {[50, 60, 40].map((y) => (
      <path key={y} d={`M0 ${y}Q25 ${y - 20} 50 ${y}T100 ${y}`} vectorEffect="non-scaling-stroke" />
    ))}
  </svg>
);

interface StageStyle extends CSSProperties {
  "--echo-pass-accent": string;
  "--echo-pass-ink": string;
  "--echo-pass-paper": string;
  "--echo-pass-stage": string;
}

export interface EchoPassProps extends EchoPassOptions, EchoSettings {
  /** Everything printed on the pass. */
  copy?: Partial<PassCopy>;
  /** Text woven into the strap. */
  strapText?: string;
  readerLabel?: string;
  grantedLabel?: string;
  accent?: string;
  ink?: string;
  paper?: string;
  /** Colour behind the pass; it shows through the slot. */
  background?: string;
}

/** Fills its parent. The strap hangs from above the top edge. */
export const EchoPass = ({
  strapText = "Echo Sys",
  readerLabel = "Tap",
  grantedLabel = "Granted",
  accent = "#0000ff",
  ink = "#050505",
  paper = "#e2e2e2",
  background = "#1a1a1a",
  size,
  gravity,
  damping,
  breeze,
  hold,
  autoPlay,
  onAccess,
  echoes,
  spread,
  delay,
  copy: printed,
  className,
  style,
  ...props
}: EchoPassProps & Omit<ComponentProps<"section">, keyof EchoPassProps>) => {
  const stageRef = useRef<HTMLElement>(null);
  const pressRef = useRef<{ x: number; y: number; isDrag: boolean }>(null);

  const pass = useEchoPass(stageRef, {
    autoPlay,
    breeze,
    damping,
    gravity,
    hold,
    onAccess,
    size,
  });

  const { hasAccess, isFlipped, layout } = pass;
  const copy = { ...DEFAULT_COPY, ...printed };
  const echo = { delay, echoes, spread };

  const stage: StageStyle = {
    ...style,
    "--echo-pass-accent": accent,
    "--echo-pass-ink": ink,
    "--echo-pass-paper": paper,
    "--echo-pass-stage": background,
    backgroundColor: background,
  };

  const unit = layout?.unit ?? 0;

  const hung = {
    height: PASS.height * unit,
    marginLeft: (-PASS.width / 2) * unit,
    marginTop: PASS.hang * unit,
    originX: 0.5,
    originY: `${-PASS.hang * unit}px`,
    rotate: pass.rotate,
    width: PASS.width * unit,
    x: pass.x,
    y: pass.y,
  };

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    pressRef.current = { isDrag: false, x: event.clientX, y: event.clientY };
    pass.grab(event.clientX, event.clientY);
  };

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    const press = pressRef.current;

    if (!press || !event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }

    press.isDrag ||= Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRAG_FROM;
    pass.move(event.clientX, event.clientY);
  };

  const handleLostCapture = () => {
    pass.letGo();
  };

  const handleFlip = () => {
    const wasDrag = pressRef.current?.isDrag === true;
    pressRef.current = null;
    pass.yieldTour();

    if (!wasDrag) {
      pass.flip();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    pass.yieldTour();
    pressRef.current = null;

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      pass.swing(event.key === "ArrowLeft" ? -0.9 : 0.9);
    }
  };

  const handleReach = () => {
    pass.yieldTour();
    pass.reach();
  };

  return (
    <MotionConfig reducedMotion="user">
      <link rel="stylesheet" href={FONT_SHEET} precedence="default" />
      <section
        aria-label={`${copy.title.join(" ")} access pass`}
        {...props}
        ref={stageRef}
        data-slot="echo-pass"
        data-access={hasAccess ? "granted" : "idle"}
        className={cn(
          "relative isolate size-full overflow-hidden antialiased select-none",
          className,
        )}
        style={stage}
      >
        <Backdrop />
        <output className="sr-only">{hasAccess ? "Access granted" : ""}</output>
        {layout ? (
          <>
            <motion.div
              className="pointer-events-none @container absolute top-0 left-0"
              style={hung}
            >
              <EchoType
                {...echo}
                title={copy.title}
                isSounding={hasAccess}
                className="[--echo-ground:var(--echo-pass-stage)] [--echo-line:var(--echo-pass-paper)]"
              />
            </motion.div>
            <Reader
              hasAccess={hasAccess}
              label={readerLabel}
              grantedLabel={grantedLabel}
              onClick={handleReach}
              style={{
                height: layout.reader.height,
                left: layout.reader.x - layout.reader.width / 2,
                top: layout.reader.y - layout.reader.height / 2,
                width: layout.reader.width,
              }}
            />
            <svg
              aria-hidden
              data-slot="echo-pass-strap"
              className="pointer-events-none absolute inset-0 size-full overflow-visible"
            >
              <Strap path={pass.leftStrap} text={strapText} unit={layout.unit} />
              <Strap path={pass.rightStrap} text={strapText} unit={layout.unit} />
            </svg>
            <motion.div
              data-slot="echo-pass-card"
              className="group @container absolute top-0 left-0"
              style={hung}
            >
              <div className="size-full perspective-[1400px] [--spacing:calc(100cqw/120)]">
                <motion.div
                  className="relative size-full transform-3d"
                  style={{ rotateX: pass.pitch, rotateY: pass.yaw }}
                >
                  <span className="absolute inset-1 rounded-[calc(var(--spacing)*8)] shadow-[0_20px_50px_rgb(0_0_0/0.55)] outline-offset-8 outline-white group-has-focus-visible:outline-2" />
                  <PassFront {...echo} copy={copy} hasAccess={hasAccess} lean={pass.lean} />
                  <PassBack {...echo} copy={copy} hasAccess={hasAccess} lean={pass.lean} />
                </motion.div>
                <Clasp />
                <Button
                  aria-label={`Turn the pass over, ${isFlipped ? "back" : "front"} showing`}
                  data-slot="echo-pass-handle"
                  onClick={handleFlip}
                  onKeyDown={handleKeyDown}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onLostPointerCapture={handleLostCapture}
                  className="absolute inset-0 cursor-grab touch-none rounded-[calc(var(--spacing)*8)] outline-0 active:cursor-grabbing"
                />
              </div>
            </motion.div>
          </>
        ) : null}
      </section>
    </MotionConfig>
  );
};
