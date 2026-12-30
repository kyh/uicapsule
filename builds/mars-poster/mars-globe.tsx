"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cn } from "cn";
import { useReducedMotion } from "motion/react";
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef } from "react";
import type { ComponentProps, PointerEvent } from "react";

import { createGlobe, REACH } from "./globe-engine";
import type { GlobeEngine, GlobeTuning, GlobeView } from "./globe-engine";
import { LANDING_SITES } from "./sites";
import type { LandingSite } from "./sites";

const NEEDLE = { x: 0.739, y: -0.4 };
const TAP_SLOP = 4;
const LEAN = 0.05;

const Star = ({ className, ...props }: ComponentProps<"svg">) => (
  <svg
    {...props}
    aria-hidden
    className={cn("fill-none stroke-current [stroke-width:1.5]", className)}
    viewBox="-1 -1 42 42"
  >
    <path d="M20 0 23 17 40 20 23 23 20 40 17 23 0 20 17 17Z" />
  </svg>
);

export interface MarsGlobeProps extends Partial<Omit<GlobeTuning, "reduced">> {
  sites?: LandingSite[];
  /** The site under the star. */
  value: string;
  onValueChange: (id: string) => void;
  onDepart?: () => void;
  onLand?: () => void;
  /** Called every frame with the coordinates under the star. */
  onTravel?: (latitude: number, longitude: number) => void;
  /** Prints every site's name beside its mark. */
  names?: boolean;
}

interface Hold {
  id: number;
  moved: boolean;
  time: number;
  x: number;
  y: number;
}

const useGlobe = (props: MarsGlobeProps) => {
  const {
    density = 0,
    drift = 0.03,
    forest = "#2a5a43",
    friction = 0.9,
    grain = 1,
    homing = 1.6,
    ink = "#1a1a1a",
    landmarks = true,
    onDepart,
    onLand,
    onTravel,
    onValueChange,
    paper = "#e6e2d6",
    rust = "#cc5a38",
    sites = LANDING_SITES,
    terraform = 0,
    value,
  } = props;

  const reduced = useReducedMotion() ?? false;
  const canvas = useRef<HTMLCanvasElement>(null);
  const star = useRef<HTMLSpanElement>(null);
  const marks = useRef(new Map<string, HTMLElement>());
  const engine = useRef<GlobeEngine | null>(null);

  const place = useEffectEvent((view: GlobeView) => {
    const radius = (canvas.current?.clientWidth ?? 0) / REACH / 2;

    if (star.current) {
      star.current.style.transform = `translate(${view.star.x * radius}px, ${view.star.y * radius}px) rotate(${view.star.spin}rad)`;
    }

    for (const [index, site] of sites.entries()) {
      const node = marks.current.get(site.id);
      const at = view.marks[index];

      if (node && at) {
        node.style.transform = `translate(${at.x * radius}px, ${at.y * radius}px)`;
        node.dataset.side = at.front ? "near" : "far";
      }
    }

    onTravel?.(view.latitude, view.longitude);
  });

  const pick = useEffectEvent((index: number) => {
    const site = sites[index];

    if (site && site.id !== value) {
      onValueChange(site.id);
    }
  });

  const tuning = useMemo(
    () => ({
      density,
      drift,
      forest,
      friction,
      grain,
      homing,
      ink,
      landmarks,
      paper,
      reduced,
      rust,
      terraform,
    }),
    [
      density,
      drift,
      forest,
      friction,
      grain,
      homing,
      ink,
      landmarks,
      paper,
      reduced,
      rust,
      terraform,
    ],
  );

  const tune = useEffectEvent((globe: GlobeEngine) => {
    globe.configure(tuning);
  });

  const depart = useEffectEvent(() => {
    onDepart?.();
  });

  const land = useEffectEvent(() => {
    onLand?.();
  });

  useLayoutEffect(() => {
    const node = canvas.current;

    if (!node) {
      return () => {
        engine.current = null;
      };
    }

    const globe = createGlobe(node, sites, NEEDLE, {
      onDepart: () => {
        depart();
      },
      onFrame: (view) => {
        place(view);
      },
      onLand: () => {
        land();
      },
      onPick: (index) => {
        pick(index);
      },
    });

    const observer = new ResizeObserver(globe.resize);

    engine.current = globe;
    tune(globe);
    observer.observe(node);
    document.addEventListener("visibilitychange", globe.wake);

    return () => {
      engine.current = null;
      observer.disconnect();
      document.removeEventListener("visibilitychange", globe.wake);
      globe.stop();
    };
  }, [sites]);

  useLayoutEffect(() => {
    engine.current?.configure(tuning);
  }, [tuning]);

  useEffect(() => {
    engine.current?.fly(
      Math.max(
        0,
        sites.findIndex((site) => site.id === value),
      ),
    );
  }, [sites, value]);

  useEffect(() => {
    const follow = (event: globalThis.PointerEvent) => {
      if (event.pointerType === "mouse") {
        engine.current?.lean(
          (event.clientX / window.innerWidth - 0.5) * 2 * LEAN,
          (event.clientY / window.innerHeight - 0.5) * 2 * LEAN,
        );
      }
    };

    window.addEventListener("pointermove", follow);

    return () => {
      window.removeEventListener("pointermove", follow);
    };
  }, []);

  return { canvas, engine, marks, sites, star };
};

const locate = (globe: HTMLElement, { x, y }: Pick<Hold, "x" | "y">) => {
  const box = globe.getBoundingClientRect();

  return {
    x: ((x - box.left) / box.width - 0.5) * 2,
    y: ((y - box.top) / box.height - 0.5) * 2,
  };
};

/**
 * A printed planet on a bearing. Throw it and it runs down, then settles the nearest landing site
 * under the star; arrow keys step through the same sites.
 */
export const MarsGlobe = ({
  sites: sitesProp,
  value,
  onValueChange,
  onDepart,
  onLand,
  onTravel,
  names = false,
  density,
  drift,
  forest,
  friction,
  grain,
  homing,
  ink,
  landmarks,
  paper,
  rust,
  terraform,
  className,
  ...props
}: MarsGlobeProps & Omit<ComponentProps<"div">, keyof MarsGlobeProps | "children">) => {
  const { canvas, engine, marks, sites, star } = useGlobe({
    density,
    drift,
    forest,
    friction,
    grain,
    homing,
    ink,
    landmarks,
    onDepart,
    onLand,
    onTravel,
    onValueChange,
    paper,
    rust,
    sites: sitesProp,
    terraform,
    value,
  });

  const hold = useRef<Hold | null>(null);
  const thrown = useRef(false);

  const release = (event: PointerEvent<HTMLElement>) => {
    if (hold.current?.moved === true) {
      engine.current?.release(event.timeStamp - hold.current.time > 90);
    }

    hold.current = null;
  };

  return (
    <div
      {...props}
      data-slot="mars-globe"
      className={cn(
        "relative aspect-square touch-pan-y rounded-full select-none cursor-grab active:cursor-grabbing",
        className,
      )}
      onClickCapture={(event) => {
        if (thrown.current) {
          event.preventDefault();
          event.stopPropagation();
          thrown.current = false;
        }
      }}
      onPointerCancel={release}
      onPointerDown={(event) => {
        thrown.current = false;

        if (event.button === 0 && event.isPrimary) {
          hold.current = {
            id: event.pointerId,
            moved: false,
            time: event.timeStamp,
            x: event.clientX,
            y: event.clientY,
          };
        }
      }}
      onPointerMove={(event) => {
        const held = hold.current;

        if (held?.id !== event.pointerId) {
          return;
        }

        const { x, y } = locate(event.currentTarget, { x: event.clientX, y: event.clientY });

        if (held.moved) {
          engine.current?.pull(x, y, (event.timeStamp - held.time) / 1000);
          held.time = event.timeStamp;
        } else if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > TAP_SLOP) {
          const start = locate(event.currentTarget, held);

          held.moved = true;
          thrown.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          engine.current?.grab(start.x, start.y);
          engine.current?.pull(x, y, (event.timeStamp - held.time) / 1000);
          held.time = event.timeStamp;
        }
      }}
      onPointerUp={release}
    >
      <canvas
        ref={canvas}
        aria-hidden
        className="absolute left-1/2 top-1/2 aspect-square -translate-1/2"
        style={{ width: `${REACH * 100}%` }}
      />
      <RadioGroup
        aria-label="Landing site"
        className="absolute left-1/2 top-1/2 size-0"
        value={value}
        onValueChange={onValueChange}
      >
        {sites.map((site) => (
          <Radio.Root
            key={site.id}
            ref={(node) => {
              if (node) {
                marks.current.set(site.id, node);
              } else {
                marks.current.delete(site.id);
              }
            }}
            aria-label={site.name}
            className="group/mark absolute -left-4 -top-4 grid size-8 cursor-pointer place-items-center rounded-full outline-0 outline-(--ink) transition-opacity duration-200 focus-visible:outline-2 data-[side=far]:pointer-events-none data-[side=far]:opacity-0"
            value={site.id}
          >
            <svg
              aria-hidden
              className="size-3 stroke-(--ink) [stroke-width:1.5] transition-[scale,opacity] duration-200 group-hover/mark:scale-150 group-data-checked/mark:opacity-0"
              viewBox="0 0 12 12"
            >
              <path d="M6 0v12M0 6h12" />
            </svg>
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute top-1/2 left-7 -translate-y-1/2 bg-(--paper) px-1.5 py-0.5 font-(family-name:--mono) text-[10px] leading-3 whitespace-nowrap text-(--ink) uppercase transition-opacity duration-150 group-hover/mark:opacity-100 group-focus-visible/mark:opacity-100",
                names ? "opacity-100 group-data-checked/mark:opacity-0" : "opacity-0",
              )}
            >
              {site.name}
            </span>
          </Radio.Root>
        ))}
      </RadioGroup>
      <span
        ref={star}
        aria-hidden
        data-slot="mars-globe-star"
        className="pointer-events-none absolute left-1/2 top-1/2 size-0 text-(--ink)"
      >
        <Star className="absolute size-(--star,40px) -translate-1/2" />
      </span>
    </div>
  );
};
