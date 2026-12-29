"use client";

import { Button } from "@base-ui/react/button";
import { cn } from "cn";
import { useReducer, useRef } from "react";
import type { ComponentProps } from "react";

import { Ground } from "./ground";
import { MarsGlobe } from "./mars-globe";
import type { MarsGlobeProps } from "./mars-globe";
import { Figures, Pill, PillToggle, Roll } from "./poster-parts";
import { formatElevation, LANDING_SITES, pressureAt } from "./sites";
import type { LandingSite } from "./sites";
import { TicketDialog } from "./ticket-dialog";
import { useTour } from "./use-tour";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Abril+Fatface&family=Space+Mono&family=Syne:wght@700&display=swap";

const EN_ROUTE = "— — —";

export interface PosterCopy {
  agency: string;
  arrival: string[];
  links: string[];
  mission: string;
  protocol: string;
  ticket: string;
  title: string;
}

const COPY: PosterCopy = {
  agency: "KOA // Ares Division",
  arrival: ["Do not panic", "Est. arrival", "T-minus 12Y"],
  links: ["Manifest", "Trajectory", "Colonize"],
  mission: "Mission 2034",
  protocol: "Terraform Protocol",
  ticket: "Pre-order ticket",
  title: "MARS",
};

interface PosterState {
  active: boolean;
  grown: boolean;
  landed: boolean;
  site: string;
  ticket: boolean;
}

type PosterAction =
  | { type: "site"; site: string }
  | { type: "grown"; grown: boolean }
  | { type: "active"; active: boolean }
  | { type: "ticket"; ticket: boolean }
  | { type: "depart" | "land" };

const posterReducer = (state: PosterState, action: PosterAction) => {
  switch (action.type) {
    case "site": {
      return { ...state, site: action.site };
    }

    case "grown": {
      return { ...state, grown: action.grown };
    }

    case "active": {
      return { ...state, active: action.active };
    }

    case "ticket": {
      return { ...state, ticket: action.ticket };
    }

    case "depart":
    case "land": {
      return { ...state, landed: action.type === "land" };
    }

    default: {
      return state;
    }
  }
};

const climateOf = (site: LandingSite, grown: boolean) => [
  { label: "Atmosphere", value: grown ? "21% O2" : "95% CO2" },
  { label: "Gravity", value: "3.721 M/S²" },
  { label: "Temp", value: grown ? "+14°C" : "−63°C" },
  { label: "Elevation", value: formatElevation(site.elevation) },
  {
    label: "Pressure",
    value: grown
      ? `${Math.round(pressureAt(site.elevation) * 160)} MBAR`
      : `${pressureAt(site.elevation).toFixed(1)} MBAR`,
  },
];

const coordinates = (latitude: number, longitude: number) =>
  `${Math.abs(latitude).toFixed(1)}°${latitude < 0 ? "S" : "N"} ${longitude.toFixed(1)}°E`;

const sectorOf = (longitude: number) => `Sector ${Math.floor(longitude / 45) + 1}`;

type GlobeLook = Pick<
  MarsGlobeProps,
  | "density"
  | "forest"
  | "friction"
  | "grain"
  | "homing"
  | "ink"
  | "landmarks"
  | "names"
  | "paper"
  | "rust"
>;

export interface MarsPosterProps extends GlobeLook {
  sites?: LandingSite[];
  copy?: Partial<PosterCopy>;
  /** Radians per second the resting globe turns about the star. */
  drift?: number;
  /** The ground's own red, a shade deeper than the globe's. */
  soil?: string;
  /** Travels between sites until someone touches the page. */
  autoplay?: boolean;
  /** Seconds the tour spends at each site. */
  interval?: number;
  /** Seconds without input before the tour picks up again. */
  idle?: number;
}

const themeOf = ({
  forest = "#2a5a43",
  ink = "#121212",
  paper = "#e6e2d6",
  soil = "#c85228",
}: Pick<MarsPosterProps, "forest" | "ink" | "paper" | "soil">) => ({
  "--display": '"Abril Fatface", "Bodoni 72", Didot, serif',
  "--forest": forest,
  "--ink": ink,
  "--mono": '"Space Mono", ui-monospace, monospace',
  "--paper": paper,
  "--rust": soil,
  "--sans": '"Syne", ui-sans-serif, system-ui, sans-serif',
  color: ink,
});

const fitOf = (title: string) => ({
  "--fit": Math.min(1, 5.4 / Math.max(title.length, 1)),
  color: "var(--ink)",
});

export const MarsPoster = ({
  sites = LANDING_SITES,
  copy,
  drift = 0.03,
  soil,
  autoplay = false,
  interval = 3.4,
  idle = 7,
  density,
  forest,
  friction,
  grain,
  homing,
  ink,
  landmarks,
  names,
  paper,
  rust,
  className,
  style,
  ...props
}: MarsPosterProps & Omit<ComponentProps<"main">, keyof MarsPosterProps | "children">) => {
  const text = { ...COPY, ...copy };

  const [state, dispatch] = useReducer(posterReducer, {
    active: true,
    grown: false,
    landed: true,
    site: sites[0]?.id ?? "",
    ticket: false,
  });

  const place = useRef<HTMLSpanElement>(null);
  const sector = useRef<HTMLSpanElement>(null);
  const needle = useRef<HTMLSpanElement>(null);

  const at = Math.max(
    0,
    sites.findIndex((site) => site.id === state.site),
  );

  const site = sites[at] ?? LANDING_SITES[0];

  const advance = () => {
    dispatch({ site: sites[(at + 1) % sites.length]?.id ?? state.site, type: "site" });
  };

  const touch = useTour({
    act: (index) => {
      if (index % 4 === 3) {
        dispatch({ grown: !state.grown, type: "grown" });
      } else {
        advance();
      }
    },
    enabled: autoplay && !state.ticket,
    idle,
    interval,
  });

  if (!site) {
    return null;
  }

  const travel = (latitude: number, longitude: number) => {
    if (place.current && sector.current && needle.current) {
      place.current.textContent = coordinates(latitude, longitude);
      sector.current.textContent = sectorOf(longitude);
      needle.current.style.rotate = `${longitude - (sites[0]?.longitude ?? 0) + 30}deg`;
    }
  };

  const theme = themeOf({ forest, ink, paper, soil });

  const climate = climateOf(site, state.grown).map((line, index) =>
    index > 2 && !state.landed ? { ...line, value: EN_ROUTE } : line,
  );

  return (
    <main
      {...props}
      data-slot="mars-poster"
      className={cn(
        "@container-size relative h-full min-h-[600px] w-full overflow-clip bg-(--paper) font-(family-name:--sans) text-(--ink) antialiased",
        className,
      )}
      style={{ ...theme, ...style }}
      onKeyDownCapture={touch}
      onPointerDownCapture={touch}
    >
      <link href={FONTS} precedence="default" rel="stylesheet" />
      <div className="absolute inset-0 [--center:calc(100cqh-var(--ground)-var(--globe)*0.2585)] [--globe:min(96.7cqh,116cqw)] [--ground:25cqh] [--star:calc(var(--globe)*0.0404)]">
        <MarsGlobe
          id="trajectory"
          className="absolute top-(--center) left-1/2 w-(--globe) -translate-1/2"
          density={density}
          drift={state.active ? drift : 0}
          forest={forest}
          friction={friction}
          grain={grain}
          homing={homing}
          ink={ink}
          landmarks={landmarks}
          names={names}
          paper={paper}
          rust={rust}
          sites={sites}
          terraform={state.grown ? 1 : 0}
          value={state.site}
          onDepart={() => {
            dispatch({ type: "depart" });
          }}
          onLand={() => {
            dispatch({ type: "land" });
          }}
          onTravel={travel}
          onValueChange={(id) => {
            dispatch({ site: id, type: "site" });
          }}
        />
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-6 font-(family-name:--mono) text-xs leading-[18px] tracking-[0.05em] uppercase *:pointer-events-auto @max-[640px]:text-[10px] @max-[640px]:tracking-normal">
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="size-2 animate-pulse rounded-full bg-(--rust) motion-reduce:animate-none" />
            {text.agency}
          </span>
          <nav aria-label="Mission" className="flex gap-5 @max-[640px]:gap-2">
            {text.links.map((link) => (
              <a
                key={link}
                className="-my-2 py-2 underline-offset-4 outline-0 outline-(--ink) hover:underline focus-visible:outline-2"
                href={`#${link.toLowerCase()}`}
              >
                {link}
              </a>
            ))}
          </nav>
        </header>
        <Figures
          className="top-[calc(var(--center)-var(--globe)*0.308)] left-[5cqw] [@container_(max-aspect-ratio:11/10)]:top-16 [@container_(max-aspect-ratio:11/10)]:left-6"
          lines={climate}
        >
          [<Roll>{state.grown ? "Habitable" : "Uninhabitable"}</Roll>]
        </Figures>
        <Figures
          id="manifest"
          className="top-[calc(var(--center)-var(--globe)*0.2725)] right-[5cqw] text-right [@container_(max-aspect-ratio:11/10)]:top-16 [@container_(max-aspect-ratio:11/10)]:right-6"
          lines={[
            { label: "Distance", value: "225M KM" },
            { label: "Transit", value: "7 months" },
            { label: "Crew capacity", value: state.landed ? String(site.crew) : EN_ROUTE },
          ]}
        >
          <Button
            className="cursor-pointer uppercase underline-offset-4 outline-0 outline-offset-4 outline-(--ink) hover:underline focus-visible:outline-2"
            onClick={() => {
              dispatch({ ticket: true, type: "ticket" });
            }}
          >
            [{text.ticket}]
          </Button>
        </Figures>
        <h1
          className="pointer-events-none absolute top-[calc(var(--center)-var(--globe)*0.09)] left-1/2 z-10 -translate-1/2 font-(family-name:--display) text-[calc(var(--globe)*0.2618*var(--fit))] leading-[0.8] font-bold tracking-[-0.04em] whitespace-nowrap select-none"
          style={fitOf(text.title)}
        >
          {text.title}
        </h1>
        <div className="pointer-events-none absolute top-[calc(var(--center)-var(--globe)*0.0065)] left-1/2 z-20 flex w-[min(100%,640px)] -translate-x-1/2 -translate-y-[13.5px] flex-wrap justify-center gap-3 px-4 *:pointer-events-auto @max-[640px]:gap-2">
          <Pill
            onClick={() => {
              dispatch({ site: sites[0]?.id ?? "", type: "site" });
            }}
          >
            {text.mission}
          </Pill>
          <PillToggle
            pressed={state.grown}
            tone="accent"
            onPressedChange={(grown) => {
              dispatch({ grown, type: "grown" });
            }}
          >
            {text.protocol}
          </PillToggle>
          <PillToggle
            pressed={state.active}
            onPressedChange={(active) => {
              dispatch({ active, type: "active" });
            }}
          >
            Status: {state.active ? "Active" : "Standby"}
          </PillToggle>
        </div>
        <Ground
          id="colonize"
          className="absolute inset-x-0 bottom-0 z-20 h-(--ground)"
          ridge={site.ridge}
        >
          <div className="absolute inset-x-6 bottom-6 flex items-end justify-between font-(family-name:--mono) text-[12.8px] leading-[19px] uppercase @max-[640px]:text-[11px] @max-[640px]:leading-4">
            <p>
              <span ref={sector} className="block">
                {sectorOf(site.longitude)}
              </span>
              <span className="block">
                <Roll>{state.landed ? site.name : "En route"}</Roll>
              </span>
              <span className="block">
                <Roll>{state.landed ? `Base ${site.base}` : EN_ROUTE}</Roll>
              </span>
            </p>
            <div className="absolute bottom-0 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
              <span
                ref={place}
                className="text-[10.4px] leading-3 whitespace-nowrap tabular-nums"
              />
              <Button
                aria-label="Next landing site"
                className="grid size-[60px] cursor-pointer place-items-center rounded-full border border-(--paper)/70 outline-0 outline-offset-4 outline-(--paper) transition-[background-color,scale] duration-200 hover:bg-(--paper)/15 focus-visible:outline-2 active:scale-95"
                onClick={advance}
              >
                <span ref={needle} className="h-px w-full rotate-30 bg-(--paper)/70" />
              </Button>
            </div>
            <p className="text-right">
              {text.arrival.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </p>
          </div>
        </Ground>
      </div>
      <p aria-live="polite" className="sr-only">
        {state.landed ? `Landed at ${site.name}` : ""}
      </p>
      <TicketDialog
        mission={text.mission}
        open={state.ticket}
        site={site}
        style={theme}
        onOpenChange={(ticket) => {
          dispatch({ ticket, type: "ticket" });
        }}
      />
    </main>
  );
};
