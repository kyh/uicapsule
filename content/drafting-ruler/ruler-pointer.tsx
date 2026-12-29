import { AnimatePresence, motion, useTransform } from "motion/react";
import { cn } from "cn";

import { Pencil } from "./pencil";
import { strokePath } from "./pencil-mark";
import { edgeOffset, INCH, RULER_HEIGHT } from "./ruler-geometry";
import type { Ruler } from "./use-ruler";

interface PointerProps {
  lead: string;
  ruler: Ruler;
  stacked: boolean;
  unit: number;
  weight: number;
  zero: number;
}

const Readout = ({ ruler, stacked, unit, zero }: Omit<PointerProps, "lead" | "weight">) => {
  const { drawn, from, pencilState, tickAt } = ruler;
  const bottom = pencilState?.edge === "in";
  const x = useTransform(() => (zero + drawn.get()) * unit);

  const length = () => {
    const at = tickAt(pencilState?.edge ?? null, drawn.get());

    return pencilState?.drawing === true ? Math.abs(at - from.get()) : at;
  };

  const metric = useTransform(() => `${length().toFixed(2)} cm`);
  const imperial = useTransform(() => `${(length() / INCH).toFixed(3)} in`);

  return (
    <motion.div
      data-slot="drafting-ruler-readout"
      className="pointer-events-none absolute left-0 w-px bg-red-500/80 shadow-[0_0_4px_rgb(239_68_68/0.5)]"
      style={{ height: RULER_HEIGHT * unit, top: (-RULER_HEIGHT * unit) / 2, x }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12 }}
    >
      <div
        className={cn(
          "absolute right-0 translate-x-3.5 rounded-[5px] bg-slate-800 px-2.5 py-1.5 text-[13px] leading-none font-medium whitespace-pre text-white tabular-nums shadow-lg",
          bottom ? "top-[calc(100%+12px)]" : "bottom-[calc(100%+12px)]",
        )}
      >
        <motion.span className="relative z-1">{metric}</motion.span>
        <span className={cn("relative z-1 text-slate-400", stacked && "block h-1.5 opacity-0")}>
          {" | "}
        </span>
        <motion.span className="relative z-1">{imperial}</motion.span>
        <span
          className={cn(
            "absolute right-3.5 size-2 translate-x-1/2 rotate-45 bg-slate-800",
            bottom ? "-top-1" : "-bottom-1",
          )}
        />
      </div>
    </motion.div>
  );
};

const LiveStroke = ({ lead, ruler, unit, weight, zero }: Omit<PointerProps, "stacked">) => {
  const { drawn, from } = ruler;
  const x = useTransform(() => (zero + Math.min(from.get(), drawn.get())) * unit);

  const path = useTransform(() =>
    strokePath(Math.max(0.5, Math.abs(drawn.get() - from.get()) * unit), 1),
  );

  return (
    <motion.svg
      aria-hidden="true"
      className="pointer-events-none absolute left-0 size-px overflow-visible fill-none"
      style={{ top: edgeOffset(ruler.pencilState?.edge ?? "cm") * unit, x }}
    >
      <motion.path d={path} stroke={lead} strokeLinecap="round" strokeWidth={weight} />
    </motion.svg>
  );
};

/** Everything that rides along the ruler: the red cursor line, the line being drawn, the pencil. */
export const RulerPointer = ({ lead, ruler, stacked, unit, weight, zero }: PointerProps) => {
  const { drawn, pencilState } = ruler;
  const edge = pencilState?.edge ?? null;
  const x = useTransform(() => (zero + drawn.get()) * unit);

  return (
    <>
      {pencilState?.drawing === true && (
        <LiveStroke lead={lead} ruler={ruler} unit={unit} weight={weight} zero={zero} />
      )}
      <AnimatePresence>
        {pencilState && (
          <Readout key="readout" ruler={ruler} stacked={stacked} unit={unit} zero={zero} />
        )}
      </AnimatePresence>
      <motion.div className="absolute top-0 left-0 size-0" style={{ x }}>
        <AnimatePresence>
          {edge && (
            <Pencil
              key={edge}
              flip={edge === "in"}
              lead={lead}
              ruler={ruler}
              top={edgeOffset(edge) * unit}
              unit={unit}
            />
          )}
        </AnimatePresence>
      </motion.div>
    </>
  );
};
