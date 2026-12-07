import type { ReactNode } from "react";
import { cn } from "cn";

const line = "bg-foreground/15";
const stroke = "border-foreground/20";
const fill = "bg-foreground/[0.06]";

const Bar = ({ className }: { className?: string }) => (
  <div className={cn("h-1.5 rounded-full", line, className)} />
);

const Island = () => (
  <div className="flex flex-col items-center gap-6">
    <div className="bg-foreground flex h-9 w-36 items-center gap-2 rounded-full px-2">
      <div className="bg-background/30 size-5 rounded-full" />
      <div className="bg-background/30 h-1.5 flex-1 rounded-full" />
      <div className="bg-primary size-2 rounded-full" />
    </div>
    <div className="flex w-full flex-col gap-2">
      <Bar className="w-3/4" />
      <Bar className="w-1/2" />
    </div>
  </div>
);

const VolumeSlider = () => (
  <div className="flex items-end justify-center gap-5">
    <div className={cn("relative h-40 w-14 overflow-hidden rounded-3xl border", stroke, fill)}>
      <div className="bg-foreground/20 absolute inset-x-0 bottom-0 h-3/5" />
    </div>
    <div className={cn("relative h-28 w-14 overflow-hidden rounded-3xl border", stroke, fill)}>
      <div className="bg-foreground/20 absolute inset-x-0 bottom-0 h-1/3" />
    </div>
  </div>
);

const CardStack = () => (
  <div className="relative mx-auto h-40 w-36">
    {[2, 1, 0].map((depth) => (
      <div
        key={depth}
        className={cn("bg-background absolute inset-x-0 top-0 h-32 rounded-2xl border p-3", stroke)}
        style={{ transform: `translateY(${depth * 12}px) scale(${1 - depth * 0.06})` }}
      >
        <Bar className="w-2/3" />
        <Bar className="mt-2 w-1/3" />
      </div>
    ))}
  </div>
);

const DrumPicker = () => (
  <div className="flex flex-col items-center gap-3">
    {[0.3, 0.6, 1, 0.6, 0.3].map((opacity, index) => (
      <div
        key={index}
        className={cn(
          "flex h-7 w-36 items-center justify-center rounded-lg",
          index === 2 && cn("border", stroke, fill),
        )}
        style={{ opacity }}
      >
        <Bar className="w-14" />
      </div>
    ))}
  </div>
);

const Dial = () => (
  <div className="flex flex-col items-center gap-5">
    <div className={cn("relative size-36 rounded-full border-[10px]", stroke)}>
      <div className="border-foreground/40 absolute -inset-[10px] rounded-full border-[10px] border-r-transparent border-b-transparent" />
      <div className={cn("absolute inset-6 flex items-center justify-center rounded-full", fill)}>
        <div className="bg-foreground/30 h-6 w-10 rounded-md" />
      </div>
    </div>
    <div className="flex gap-2">
      <div className={cn("size-8 rounded-full border", stroke)} />
      <div className={cn("size-8 rounded-full border", stroke)} />
    </div>
  </div>
);

const Toggle = () => (
  <div className="flex flex-col items-center gap-6">
    <div className={cn("flex h-14 w-28 items-center rounded-full border p-1.5", stroke, fill)}>
      <div className="bg-foreground/80 size-11 rounded-full" />
    </div>
    <div
      className={cn("flex h-14 w-28 items-center justify-end rounded-full border p-1.5", stroke)}
    >
      <div className={cn("size-11 rounded-full border", stroke, fill)} />
    </div>
  </div>
);

const Like = () => (
  <div className="flex flex-col items-center gap-4">
    <svg viewBox="0 0 24 24" className="text-primary size-16" fill="currentColor">
      <path d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2 0 3.4 1.1 4.4 2.5C12 6.1 13.4 5 15.4 5 19 5 21 8.6 19.6 11.8 17.5 16.4 12 21 12 21z" />
    </svg>
    <Bar className="w-12" />
  </div>
);

const Chart = () => (
  <div className="flex w-full flex-col gap-3">
    <Bar className="w-1/3" />
    <div className="bg-foreground/25 h-5 w-1/2 rounded-md" />
    <svg viewBox="0 0 160 80" className="text-foreground/40 w-full" fill="none">
      <path
        d="M0 62 L18 54 L34 58 L52 38 L70 44 L88 26 L106 32 L124 14 L142 22 L160 8"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path d="M0 79 H160" stroke="currentColor" strokeOpacity="0.4" />
    </svg>
  </div>
);

const Unlock = () => (
  <div className="relative mx-auto grid size-36 grid-cols-3 place-items-center">
    <svg viewBox="0 0 144 144" className="text-foreground/40 absolute inset-0" fill="none">
      <path d="M24 24 L72 72 L120 72 L120 120" stroke="currentColor" strokeWidth="3" />
    </svg>
    {Array.from({ length: 9 }, (_, index) => (
      <div
        key={index}
        className={cn(
          "relative size-4 rounded-full border-2",
          stroke,
          [0, 4, 5, 8].includes(index) && "bg-foreground/50",
        )}
      />
    ))}
  </div>
);

const ContextMenu = () => (
  <div className="flex flex-col gap-3">
    <div className={cn("h-20 rounded-2xl border", stroke, fill)} />
    <div className={cn("bg-background flex w-32 flex-col gap-3 rounded-xl border p-3", stroke)}>
      <Bar className="w-3/4" />
      <Bar className="w-1/2" />
      <Bar className="w-2/3" />
    </div>
  </div>
);

const Loaders = () => (
  <div className="grid grid-cols-2 place-items-center gap-6">
    <div className="border-foreground/40 size-10 rounded-full border-4 border-t-transparent" />
    <div className="flex gap-1.5">
      {[0.3, 0.6, 1].map((opacity) => (
        <div key={opacity} className="bg-foreground size-2.5 rounded-full" style={{ opacity }} />
      ))}
    </div>
    <div className="grid grid-cols-3 gap-1">
      {[1, 0.2, 0.5, 0.2, 0.8, 0.2, 0.5, 0.2, 1].map((opacity, index) => (
        <div key={index} className="bg-foreground size-2 rounded-[2px]" style={{ opacity }} />
      ))}
    </div>
    <div className="flex h-8 items-end gap-1">
      {[40, 80, 60, 100].map((height) => (
        <div
          key={height}
          className="bg-foreground/40 w-1.5 rounded-full"
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  </div>
);

const SplitButton = () => (
  <div className="flex flex-col items-center gap-3">
    <div className="bg-foreground flex h-10 w-40 overflow-hidden rounded-full">
      <div className="flex flex-1 items-center justify-center">
        <div className="bg-background/40 h-1.5 w-12 rounded-full" />
      </div>
      <div className="border-background/20 flex w-10 items-center justify-center border-l">
        <div className="border-background/50 size-2 rotate-45 border-r-2 border-b-2" />
      </div>
    </div>
    <div className={cn("bg-background flex w-40 flex-col gap-3 rounded-xl border p-3", stroke)}>
      <Bar className="w-2/3" />
      <Bar className="w-1/2" />
    </div>
  </div>
);

const Widgets = () => (
  <div className="grid grid-cols-2 gap-3">
    <div className={cn("col-span-2 h-20 rounded-2xl border", stroke, fill)} />
    <div className={cn("aspect-square rounded-2xl border", stroke)} />
    <div className={cn("aspect-square rounded-2xl border", stroke, fill)} />
  </div>
);

const Segmented = () => (
  <div className="flex flex-col gap-5">
    <div className={cn("flex h-10 rounded-full border p-1", stroke, fill)}>
      <div className="bg-background border-foreground/20 h-full flex-1 rounded-full border" />
      <div className="flex-1" />
      <div className="flex-1" />
    </div>
    <div className="flex flex-col gap-2">
      <Bar className="w-full" />
      <Bar className="w-4/5" />
      <Bar className="w-2/3" />
    </div>
  </div>
);

const Radar = () => (
  <div className="relative mx-auto flex size-40 items-center justify-center">
    {[1, 0.72, 0.44].map((scale) => (
      <div
        key={scale}
        className={cn("absolute rounded-full border", stroke)}
        style={{ inset: `${((1 - scale) / 2) * 100}%` }}
      />
    ))}
    <div className="bg-foreground/60 size-4 rounded-full" />
    <div className={cn("absolute top-3 right-6 size-6 rounded-full border", stroke, fill)} />
    <div className={cn("absolute bottom-6 left-3 size-6 rounded-full border", stroke, fill)} />
  </div>
);

const Filmstrip = () => (
  <div className="flex flex-col gap-4">
    <div className={cn("aspect-video rounded-xl border", stroke, fill)} />
    <div className="relative flex gap-1">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className={cn("h-8 flex-1 rounded-sm border", stroke)} />
      ))}
      <div className="bg-foreground absolute -inset-y-1 left-2/5 w-0.5 rounded-full" />
    </div>
  </div>
);

const wireframes: { slug: string; art: ReactNode }[] = [
  { art: <Island />, slug: "dynamic-island" },
  { art: <VolumeSlider />, slug: "ios-volume-slider" },
  { art: <CardStack />, slug: "card-stack" },
  { art: <Dial />, slug: "tesla-climate" },
  { art: <DrumPicker />, slug: "drum-picker" },
  { art: <Toggle />, slug: "light-dark-toggle" },
  { art: <Chart />, slug: "line-chart" },
  { art: <Like />, slug: "like-button" },
  { art: <Unlock />, slug: "pattern-unlock" },
  { art: <ContextMenu />, slug: "context-menu-peek" },
  { art: <Loaders />, slug: "loaders" },
  { art: <SplitButton />, slug: "split-button" },
  { art: <Widgets />, slug: "widget-stack" },
  { art: <Segmented />, slug: "effort-picker" },
  { art: <Radar />, slug: "airdrop-radar" },
  { art: <Filmstrip />, slug: "seek-filmstrip" },
];

const COLUMNS = 8;
const PER_COLUMN = 6;

const Card = ({ art, slug }: { art: ReactNode; slug: string }) => (
  <div className="bg-background flex aspect-[9/16] w-52 flex-col rounded-[2rem] border p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(0_0_0/0.12)]">
    <div className="flex items-center justify-between">
      <Bar className="w-6" />
      <div className="flex gap-1">
        <div className={cn("size-1.5 rounded-full", line)} />
        <div className={cn("size-1.5 rounded-full", line)} />
      </div>
    </div>
    <div className="flex flex-1 flex-col justify-center">{art}</div>
    <p className="text-muted-foreground font-mono text-[10px]">{slug}</p>
  </div>
);

/** Wireframes of gallery components on a tilted wall, beside the auth form on wide screens. */
export const AuthShowcase = () => (
  <div
    aria-hidden="true"
    className="bg-muted/40 relative hidden overflow-hidden border-l select-none lg:block"
  >
    <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 scale-[0.7] rotate-[32deg] gap-5">
      {Array.from({ length: COLUMNS }, (_, column) => (
        <div
          key={column}
          className="flex flex-col gap-5"
          style={{ transform: `translateY(${(column % 2) * -160}px)` }}
        >
          {Array.from({ length: PER_COLUMN }, (_cell, row) => {
            const entry = wireframes[(column * 7 + row * 5) % wireframes.length];

            return entry === undefined ? null : <Card key={row} {...entry} />;
          })}
        </div>
      ))}
    </div>
  </div>
);
