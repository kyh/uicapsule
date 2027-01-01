"use client";

import { cn } from "cn";
import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";

import { FinkelmanControl } from "./finkelman-control";
import { FINKELMAN_SETS } from "./finkelman-sets";
import type { FinkelmanSet } from "./finkelman-sets";
import { FinkelmanTile, TILE_GRID } from "./finkelman-tile";
import { RubberHoseUi } from "./rubber-hose/rubber-hose-ui";
import { SakugaVfx } from "./sakuga/sakuga-vfx";

const TALL = 600;
const TALL_AT_FULL_SIZE = 300;

const isDark = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

  return r * 0.299 + g * 0.587 + b * 0.114 < 128;
};

const pageColor = (paper: string) => ({ "--loud-page": paper, "--pb-page": paper });

const ControlTiles = ({ set, sound }: { set: FinkelmanSet; sound: boolean }) =>
  set.controls.map((spec) => (
    <FinkelmanTile
      key={spec.name}
      title={spec.title}
      item={`${set.id}/${spec.name}`}
      tall={spec.height > (set.size ? TALL_AT_FULL_SIZE : TALL)}
      turns={set.id === "hang-time-ui"}
    >
      <FinkelmanControl control={`${set.id}/${spec.name}`} sound={sound} />
    </FinkelmanTile>
  ));

const SetTiles = ({ set, sound }: { set: FinkelmanSet; sound: boolean }) => {
  if (set.id === "rubber-hose-ui") {
    return <RubberHoseUi />;
  }

  if (set.id === "sakuga-vfx") {
    return (
      <SakugaVfx>
        <ControlTiles set={set} sound={sound} />
      </SakugaVfx>
    );
  }

  return (
    <div className={cn(TILE_GRID, set.controls.length === 4 ? "min-[560px]:grid-cols-2" : "")}>
      <ControlTiles set={set} sound={sound} />
    </div>
  );
};

const SetSection = ({ set, sound }: { set: FinkelmanSet; sound: boolean }) => (
  <section
    data-set={set.id}
    aria-label={set.name}
    className={isDark(set.paper) ? "text-[#f2f0ea] scheme-dark" : "text-[#17150f] scheme-light"}
    style={{ ...pageColor(set.paper), background: set.paper }}
  >
    <h2
      className="sticky top-0 z-10 border-b border-current/12 px-5 py-3 text-[15px] leading-6 font-semibold tracking-[-0.01em]"
      style={{ background: set.paper }}
    >
      <a
        className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        href={set.url}
        target="_blank"
        rel="noreferrer"
      >
        {set.name}
      </a>
    </h2>
    <SetTiles set={set} sound={sound} />
  </section>
);

interface FinkelmanUiOwnProps {
  /** The set to bring into view, by its id. */
  set?: string;
  /** Off silences every set that makes sound. */
  sound?: boolean;
}

type FinkelmanUiProps = Omit<ComponentProps<"div">, "children" | keyof FinkelmanUiOwnProps> &
  FinkelmanUiOwnProps;

/** Every control of Justin Finkelman's sets in one gallery, a section per set. */
const FinkelmanUi = ({
  set = "overkill-ui",
  sound = true,
  className,
  ...props
}: FinkelmanUiProps) => {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = root.current?.querySelector(`[data-set="${CSS.escape(set)}"]`);

    if (section) {
      window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY });
    }
  }, [set]);

  return (
    <div
      data-slot="finkelman-ui"
      className={cn("w-full overflow-x-clip font-sans antialiased", className)}
      {...props}
      ref={root}
    >
      {FINKELMAN_SETS.map((item) => (
        <SetSection key={item.id} set={item} sound={sound} />
      ))}
    </div>
  );
};

export { FinkelmanUi };
