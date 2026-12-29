"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@base-ui/react/button";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { cn } from "cn";

import { PLATE } from "./nib";
import type { Script } from "./nib";
import { Arches, Plate } from "./name-plate";
import type { ProtocolField } from "./use-gate";

const PEEK = 0.075;
const TURNED_AWAY = 0.8;
const HALF = PLATE.width / 2;

interface DoorProps {
  side: "left" | "right";
  gate: MotionValue<number>;
  swing: number;
  front: ReactNode;
}

const Door = ({ side, gate, swing, front }: DoorProps) => {
  const isLeft = side === "left";
  const rotateY = useTransform(gate, (at) => at * swing * (isLeft ? -1 : 1));
  const shade = useTransform(gate, [0, 0.35, 1], [0, 0.28, 0]);
  const faceBox = `${isLeft ? 0 : HALF} 0 ${HALF} ${PLATE.height}`;
  const backBox = `${isLeft ? HALF : 0} 0 ${HALF} ${PLATE.height}`;

  return (
    <motion.span
      data-slot="blackletter-card-door"
      className={cn(
        "absolute inset-y-0 block w-1/2 transform-3d",
        isLeft ? "left-0 origin-left" : "right-0 origin-right",
      )}
      style={{ rotateY }}
    >
      <span
        className={cn(
          "absolute inset-0 block overflow-hidden bg-black backface-hidden",
          isLeft ? "rounded-l-[calc(var(--spacing)*8)]" : "rounded-r-[calc(var(--spacing)*8)]",
        )}
      >
        <svg viewBox={faceBox} className="absolute inset-0 size-full">
          {front}
        </svg>
        <motion.span
          className={cn(
            "absolute inset-0 to-white/0",
            isLeft ? "bg-linear-to-l from-white" : "bg-linear-to-r from-white",
          )}
          style={{ opacity: shade }}
        />
      </span>
      <span
        className={cn(
          "absolute inset-0 block rotate-y-180 overflow-hidden border border-(--blackletter-ink) bg-[color-mix(in_oklab,var(--blackletter-paper),#000_9%)] backface-hidden",
          isLeft ? "rounded-r-[calc(var(--spacing)*8)]" : "rounded-l-[calc(var(--spacing)*8)]",
        )}
      >
        <svg viewBox={backBox} className="absolute inset-0 size-full">
          <Arches tone="ink" />
        </svg>
      </span>
    </motion.span>
  );
};

const CAPTIONS = {
  copied: () => "Copied",
  failed: () => "Selected, now copy it",
  idle: (label: string) => label,
} as const;

interface FieldRowProps {
  field: ProtocolField;
  index: number;
  isOpen: boolean;
  outcome: "copied" | "failed" | null;
  onCopy: (field: ProtocolField) => void;
}

const FieldRow = ({ field, index, isOpen, outcome, onCopy }: FieldRowProps) => {
  const isCopied = outcome === "copied";
  const value = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (outcome === "failed" && value.current) {
      document.getSelection()?.selectAllChildren(value.current);
    }
  }, [outcome]);

  return (
    <motion.li
      className="flex min-h-0 flex-1 border-b border-(--blackletter-ink)/35 last:border-b-0"
      initial={false}
      animate={{ opacity: isOpen ? 1 : 0, y: isOpen ? 0 : 10 }}
      transition={{
        bounce: 0.2,
        delay: isOpen ? 0.16 + index * 0.06 : 0,
        type: "spring",
        visualDuration: 0.35,
      }}
    >
      <Button
        data-slot="blackletter-card-field"
        data-outcome={outcome ?? undefined}
        aria-label={`Copy ${field.label}: ${field.value}`}
        onClick={() => {
          onCopy(field);
        }}
        className="group relative isolate flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 overflow-hidden px-6 text-left outline-0 transition-colors duration-200 select-text focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-(--blackletter-ink) data-[outcome=copied]:text-(--blackletter-paper)"
      >
        <span className="absolute inset-0 -z-10 bg-(--blackletter-ink)/0 transition-colors duration-150 group-hover:bg-(--blackletter-ink)/8" />
        <motion.span
          className="absolute inset-0 -z-10 origin-left bg-(--blackletter-ink)"
          initial={false}
          animate={{ scaleX: isCopied ? 1 : 0 }}
          transition={{ duration: isCopied ? 0.32 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        />
        <span className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-[length:calc(var(--spacing)*2.4)] leading-none tracking-[0.08em] uppercase opacity-75">
            {CAPTIONS[outcome ?? "idle"](field.label)}
          </span>
          <span
            ref={value}
            className="truncate text-[length:calc(var(--spacing)*3.6)] leading-[1.2]"
          >
            {field.value}
          </span>
        </span>
        <span className="relative size-4 shrink-0">
          <CopyIcon
            strokeWidth={1.5}
            className="absolute inset-0 size-full transition duration-200 group-data-[outcome=copied]:scale-50 group-data-[outcome=copied]:opacity-0"
          />
          <CheckIcon
            strokeWidth={2}
            className="absolute inset-0 size-full scale-50 opacity-0 transition duration-200 group-data-[outcome=copied]:scale-100 group-data-[outcome=copied]:opacity-100"
          />
        </span>
      </Button>
    </motion.li>
  );
};

export interface GatefoldProps {
  id: string;
  name: string;
  script: Script;
  isReady: boolean;
  fields: readonly ProtocolField[];
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCopy: (field: ProtocolField) => void;
  copied: string | null;
  failed: string | null;
  angle: number;
  /** Seconds the whole name takes to write. */
  writeTime: number;
  /** How far the doors turn, in degrees. */
  swing?: number;
  /** Overshoot of the doors, from 0 to 1. */
  bounce?: number;
}

export const Gatefold = ({
  id,
  name,
  script,
  isReady,
  fields,
  isOpen,
  onOpenChange,
  onCopy,
  copied,
  failed,
  angle,
  writeTime,
  swing = 128,
  bounce = 0.22,
  className,
  ...props
}: GatefoldProps & Omit<ComponentProps<"div">, keyof GatefoldProps>) => {
  const reduced = useReducedMotion() === true;
  const gate = useMotionValue(isOpen ? 1 : 0);
  const ink = useMotionValue(0);
  const veil = useTransform(gate, [0, 1], [reduced ? 1 : 0.85, 0]);
  const doors = useTransform(gate, [0, 1], [1, reduced ? 0 : 1]);
  const arch = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const wasOpen = useRef(isOpen);

  const moveTo = (target: number) =>
    animate(
      gate,
      target,
      reduced
        ? { duration: 0.2 }
        : { bounce: target === 0 ? 0 : bounce, type: "spring", visualDuration: 0.6 },
    );

  const swingDoors = useEffectEvent(() => moveTo(isOpen ? 1 : 0));

  const inkName = useEffectEvent(() => {
    if (reduced) {
      ink.set(1);
    }

    const from = ink.get();

    return animate(ink, 1, {
      delay: wasOpen.current ? 0.5 : 0.15,
      duration: Math.max(0.01, writeTime * (1 - from)),
      ease: "linear",
    });
  });

  useEffect(() => {
    const doorsMotion = swingDoors();

    if (isOpen !== wasOpen.current) {
      const { activeElement } = document;

      if (isOpen && activeElement === arch.current) {
        list.current?.querySelector("button")?.focus({ preventScroll: true });
      }

      if (!isOpen && list.current?.contains(activeElement) === true) {
        arch.current?.focus({ preventScroll: true });
      }
    }

    return () => {
      doorsMotion.stop();
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen || !isReady) {
      wasOpen.current = isOpen;

      return () => null;
    }

    const writing = inkName();
    wasOpen.current = false;

    return () => {
      writing.stop();
    };
  }, [isOpen, isReady]);

  useMotionValueEvent(gate, "change", (at) => {
    if (isOpen && at > TURNED_AWAY && !reduced) {
      ink.set(0);
    }
  });

  const peek = (target: number) => {
    if (!isOpen && !reduced) {
      moveTo(target);
    }
  };

  const plate = <Plate script={script} ink={ink} angle={angle} />;

  return (
    <div
      data-slot="blackletter-card-gatefold"
      data-open={isOpen ? "" : undefined}
      className={cn("relative h-70 w-full", className)}
      {...props}
    >
      <section
        id={id}
        inert={!isOpen}
        aria-label={`Contact ${name}`}
        className="absolute inset-0 overflow-hidden rounded-[calc(var(--spacing)*8)] border border-(--blackletter-ink) bg-[color-mix(in_oklab,var(--blackletter-paper),#fff_22%)]"
      >
        <ul ref={list} className="flex h-full flex-col">
          {fields.map((field, index) => (
            <FieldRow
              key={field.label}
              field={field}
              index={index}
              isOpen={isOpen}
              onCopy={onCopy}
              outcome={
                (copied === field.label && "copied") || (failed === field.label && "failed") || null
              }
            />
          ))}
        </ul>
        <motion.div
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#000,transparent_45%_55%,#000)]"
          style={{ opacity: veil }}
        />
      </section>
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-1 block perspective-[1300px]"
        style={{ opacity: doors }}
      >
        <Door side="left" gate={gate} swing={reduced ? 0 : swing} front={plate} />
        <Door side="right" gate={gate} swing={reduced ? 0 : swing} front={plate} />
      </motion.span>
      <Button
        ref={arch}
        data-slot="blackletter-card-arch"
        aria-label={`Open contact details for ${name}`}
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => {
          onOpenChange(true);
        }}
        onPointerEnter={() => {
          peek(PEEK);
        }}
        onPointerLeave={() => {
          peek(0);
        }}
        onFocus={() => {
          peek(PEEK);
        }}
        onBlur={() => {
          peek(0);
        }}
        className={cn(
          "absolute inset-0 z-2 cursor-pointer rounded-[calc(var(--spacing)*8)] outline-0 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--blackletter-ink)",
          isOpen && "pointer-events-none invisible",
        )}
      />
    </div>
  );
};
