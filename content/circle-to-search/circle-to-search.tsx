"use client";

import { useCallback, useMemo, createContext, use, useReducer, useRef } from "react";
import type { RefObject, ComponentProps } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { Search, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

const ITEMS = [
  {
    id: "pear",
    name: "Pera",
    result: "Abate Fetel pear",
    color: "#b5bf37",
    outline: "M76 33C58 33 62 65 40 93C-2 160 148 166 122 96C104 63 103 33 76 33",
  },
  {
    id: "cherry",
    stem: "M40 96Q78 54 80 19Q99 68 100 89",
    name: "Ciliegia",
    result: "Moretta cherry",
    color: "#af1845",
    outline: "M71 85a31 31 0 1 0 1 1 M122 76a32 32 0 1 0 1 1",
  },
  {
    id: "orange",
    name: "Arancia",
    result: "Tarocco blood orange",
    color: "#ff6719",
    outline: "M82 37a55 53 0 1 0 1 0",
  },
  {
    id: "fig",
    stem: "M97 35L104 17",
    name: "Fico",
    result: "Black mission fig",
    color: "#55365e",
    outline: "M95 25Q88 51 48 65C-12 91 56 168 110 132Q146 109 113 65Q100 51 102 28Z",
  },
];

type Item = (typeof ITEMS)[number];

const Fruit = ({ item }: { item: Item }) => (
  <svg viewBox="0 0 160 160" aria-label={item.name} className="size-full">
    <path fill={item.color} d={item.outline} />
    {item.id === "fig" && (
      <path
        fill="#ff9878"
        stroke="#fff4bc"
        strokeWidth="5"
        d="M95 55C85 79 39 74 50 108C66 143 120 122 103 84Z"
      />
    )}
    <path d={item.stem ?? "M80 46Q80 19 64 14"} stroke="#443626" strokeWidth="5" fill="none" />
    <path
      d={
        item.id === "fig" ? "M103 25Q74 -5 33 30Q67 46 103 25" : "M78 32Q98 -5 139 19Q106 45 78 32"
      }
      fill="#137250"
    />
    {Array.from({ length: 36 }, (_, n) => n + 1).map((n) => (
      <circle
        key={n}
        cx={35 + ((n * 37) % 92)}
        cy={75 + ((n * 19) % 56)}
        r="1.15"
        fill="#27183b"
        opacity=".23"
      />
    ))}
  </svg>
);

interface Point {
  x: number;
  y: number;
}

export interface CircleToSearchProps {
  /** Brand color for the edge glow, match outline, labels and the Done button. */
  accent?: string;
  /** Opacity of the scrim over the screen in search mode, 0–1. */
  dim?: number;
  /** Seconds per breath of the screen-edge glow. */
  pulseDuration?: number;
  /** Spring bounce of the results sheet, 0–1. */
  sheetBounce?: number;
  /** Gradient stops of the lasso stroke, start to end. */
  strokeColors?: readonly [string, string, string];
  /** Blur radius in px of the lasso's glow. */
  strokeGlow?: number;
  strokeWidth?: number;
  title?: string;
  subtitle?: string;
  hint?: string;
}

const tint = (color: string, amount: number) => `color-mix(in oklab, ${color} ${amount}%, white)`;

const alpha = (color: string, amount: number) =>
  `color-mix(in srgb, ${color} ${amount}%, transparent)`;

const DEFAULT_STROKE = ["#a5b4fc", "#f0abfc", "#67e8f9"] as const;

interface ScrimProps {
  dim: number;
  glow: string;
  pulseDuration: number;
}

const SearchScrim = ({ dim, glow, pulseDuration }: ScrimProps) => {
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pointer-events-none absolute inset-0"
    >
      <div className="absolute inset-0 bg-black" style={{ opacity: dim }} />
      <motion.div
        key={pulseDuration}
        aria-hidden
        className="absolute inset-0 rounded-[22px]"
        style={{
          boxShadow: `inset 0 0 0 2px ${alpha(glow, 70)}, inset 0 0 28px ${alpha(glow, 45)}`,
        }}
        animate={{ opacity: reduceMotion ? 0.7 : [0.4, 0.9, 0.4] }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : { duration: pulseDuration, ease: "easeInOut", repeat: Infinity }
        }
      />
    </motion.div>
  );
};

interface LassoProps {
  colors: readonly [string, string, string];
  glow: number;
  points: Point[];
  width: number;
}

const Lasso = ({ colors, glow, points, width }: LassoProps) => (
  <svg className="absolute inset-0 size-full">
    <defs>
      <linearGradient id="cts-stroke" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={colors[0]} />
        <stop offset="50%" stopColor={colors[1]} />
        <stop offset="100%" stopColor={colors[2]} />
      </linearGradient>
    </defs>
    {points.length > 1 && (
      <polyline
        points={points.map((p) => `${p.x},${p.y}`).join(" ")}
        fill="none"
        stroke="url(#cts-stroke)"
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.95"
        style={{
          filter: glow > 0 ? `drop-shadow(0 0 ${glow}px ${alpha(colors[0], 80)})` : undefined,
        }}
      />
    )}
  </svg>
);

interface ResultSheetProps {
  accent: string;
  bounce: number;
  item: Item;
  light: string;
  onDone: () => void;
}

const ResultSheet = ({ accent, bounce, item, light, onDone }: ResultSheetProps) => (
  <motion.div
    initial={{ y: "110%" }}
    animate={{ y: 0 }}
    exit={{ y: "110%" }}
    transition={{ bounce, duration: 0.5, type: "spring" }}
    className="absolute inset-x-3 bottom-[76px] z-30 rounded-[26px] bg-[#211a29]/95 p-4 shadow-2xl shadow-black/60 ring-1 ring-white/10 backdrop-blur-xl"
  >
    <div className="flex items-center gap-2 text-[11px] font-medium" style={{ color: light }}>
      <Sparkles className="size-3.5" /> Circle to Search
    </div>
    <div className="mt-2.5 flex items-center gap-3">
      <div className="size-12 shrink-0 rounded-xl">
        <Fruit item={item} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-white">{item.result}</p>
        <p className="mt-0.5 text-[11px] text-white/40">{item.name} · Italian</p>
      </div>
    </div>
    <ButtonPrimitive
      data-slot="circle-to-search-done"
      type="button"
      onClick={onDone}
      className="mt-3 w-full rounded-full py-2 text-[12px] font-semibold transition-[filter] hover:brightness-110"
      style={{
        backgroundColor: alpha(accent, 90),
        color: `color-mix(in oklab, ${accent} 30%, black)`,
      }}
    >
      Done
    </ButtonPrimitive>
  </motion.div>
);

interface SearchToggleProps {
  accent: string;
  active: boolean;
  light: string;
  onToggle: () => void;
}

const SearchToggle = ({ accent, active, light, onToggle }: SearchToggleProps) => (
  <ButtonPrimitive
    data-slot="circle-to-search-trigger"
    type="button"
    aria-pressed={active}
    onClick={onToggle}
    className={cn(
      "flex items-center gap-2 rounded-full px-4 py-2 text-[12px] font-medium backdrop-blur-md transition-colors",
      active ? "" : "bg-[#184396] text-white",
    )}
    style={
      active
        ? {
            backgroundColor: "#152044",
            boxShadow: `inset 0 0 0 1px ${alpha(light, 40)}`,
            color: tint(accent, 40),
          }
        : undefined
    }
    render={<motion.button whileTap={{ scale: 0.9 }} />}
  >
    {active ? <X className="size-3.5" /> : <Search className="size-3.5" />}
    {active ? "Exit search" : "Tap to search"}
  </ButtonPrimitive>
);

interface SearchState {
  searchMode: boolean;
  points: Point[];
  match: Item | null;
}

type SearchAction =
  | { type: "enter" }
  | { type: "reset" }
  | { type: "stroke"; points: Point[] }
  | { type: "match"; item: Item };

const INITIAL_SEARCH: SearchState = { match: null, points: [], searchMode: false };

const searchReducer = (state: SearchState, action: SearchAction) => {
  switch (action.type) {
    case "enter": {
      return { ...state, searchMode: true } satisfies SearchState;
    }

    case "reset": {
      return INITIAL_SEARCH;
    }

    case "stroke": {
      return { ...state, points: action.points } satisfies SearchState;
    }

    case "match": {
      return { ...state, match: action.item } satisfies SearchState;
    }

    default: {
      return state;
    }
  }
};

const CircleToSearchContext = createContext<
  | (Pick<Required<CircleToSearchProps>, "accent" | "subtitle" | "title"> & {
      cardRefs: RefObject<Map<string, HTMLDivElement>>;
      dispatch: (action: SearchAction) => void;
      light: string;
      match: Item | null;
      reset: () => void;
      searchMode: boolean;
    })
  | null
>(null);

const useCircleToSearch = () => {
  const context = use(CircleToSearchContext);

  if (!context) {
    throw new Error("CircleToSearch parts must be used within CircleToSearch.");
  }

  return context;
};

export const CircleToSearch = ({
  children,
  accent = "#7c86ff",
  dim = 0.35,
  pulseDuration = 2,
  sheetBounce = 0.18,
  strokeColors = DEFAULT_STROKE,
  strokeGlow = 10,
  strokeWidth = 5,
  title = "Frutta",
  subtitle = "Mercato di Bologna",
  hint = "Circle a fruit",
  className,
  ...props
}: CircleToSearchProps & Omit<ComponentProps<"div">, keyof CircleToSearchProps>) => {
  const light = tint(accent, 60);
  const [{ searchMode, points, match }, dispatch] = useReducer(searchReducer, INITIAL_SEARCH);
  const drawingRef = useRef(false);
  const pointsRef = useRef<Point[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef(new Map<string, HTMLDivElement>());

  const localPoint = (clientX: number, clientY: number) => {
    const stage = stageRef.current;

    if (!stage) {
      return null;
    }

    const rect = stage.getBoundingClientRect();
    const scale = rect.width / stage.offsetWidth || 1;

    return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale };
  };

  const finishDraw = () => {
    if (!drawingRef.current) {
      return;
    }

    drawingRef.current = false;
    const drawn = pointsRef.current;

    if (drawn.length < 8) {
      pointsRef.current = [];
      dispatch({ points: [], type: "stroke" });

      return;
    }

    const cx = drawn.reduce((sum, p) => sum + p.x, 0) / drawn.length;
    const cy = drawn.reduce((sum, p) => sum + p.y, 0) / drawn.length;

    for (const item of ITEMS) {
      const node = cardRefs.current.get(item.id);

      if (!node) {
        continue;
      }

      const rect = node.getBoundingClientRect();
      const topLeft = localPoint(rect.left, rect.top);
      const bottomRight = localPoint(rect.right, rect.bottom);

      if (!topLeft || !bottomRight) {
        continue;
      }

      if (cx >= topLeft.x && cx <= bottomRight.x && cy >= topLeft.y && cy <= bottomRight.y) {
        dispatch({ item, type: "match" });
        break;
      }
    }
  };

  const reset = useCallback(() => {
    drawingRef.current = false;
    pointsRef.current = [];
    dispatch({ type: "reset" });
  }, []);

  const context = useMemo(
    () => ({ accent, cardRefs, dispatch, light, match, reset, searchMode, subtitle, title }),
    [accent, cardRefs, dispatch, light, match, reset, searchMode, subtitle, title],
  );

  return (
    <div
      {...props}
      data-slot="circle-to-search"
      className={cn(
        "relative overflow-hidden w-[450px] h-[550px] bg-[#f1eadb] rounded-[22px] shadow-2xl",
        className,
      )}
    >
      <CircleToSearchContext value={context}>
        <div ref={stageRef} className="absolute inset-0">
          {children ?? (
            <>
              <CircleToSearchCatalog />
              <CircleToSearchControls />
            </>
          )}
          <AnimatePresence>
            {searchMode && (
              <SearchScrim key="mode" dim={dim} glow={light} pulseDuration={pulseDuration} />
            )}
          </AnimatePresence>

          {searchMode && (
            <div
              className="absolute inset-0 z-20 cursor-crosshair touch-none"
              onPointerDown={(event) => {
                if (match) {
                  return;
                }

                drawingRef.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
                const point = localPoint(event.clientX, event.clientY);

                if (point) {
                  pointsRef.current = [point];
                  dispatch({ points: [point], type: "stroke" });
                }
              }}
              onPointerMove={(event) => {
                if (!drawingRef.current) {
                  return;
                }

                const point = localPoint(event.clientX, event.clientY);

                if (point) {
                  pointsRef.current = [...pointsRef.current, point];
                  dispatch({ points: pointsRef.current, type: "stroke" });
                }
              }}
              onPointerUp={finishDraw}
              onPointerCancel={reset}
            >
              <Lasso colors={strokeColors} glow={strokeGlow} points={points} width={strokeWidth} />
            </div>
          )}

          <AnimatePresence>
            {match && (
              <ResultSheet
                key="sheet"
                accent={accent}
                bounce={sheetBounce}
                item={match}
                light={light}
                onDone={reset}
              />
            )}
          </AnimatePresence>

          {searchMode && !match && (
            <p
              className="pointer-events-none absolute inset-x-0 bottom-[72px] mx-auto w-fit rounded-full bg-[#152044] px-3 py-1 z-20 text-center text-[12px] font-medium"
              style={{ color: alpha(tint(accent, 40), 90) }}
            >
              {hint}
            </p>
          )}
        </div>
      </CircleToSearchContext>
    </div>
  );
};

export const CircleToSearchCatalog = ({
  className,
  ...props
}: Omit<ComponentProps<"div">, "children">) => {
  const { title, subtitle, cardRefs, match, light } = useCircleToSearch();

  return (
    <div
      {...props}
      data-slot="circle-to-search-catalog"
      className={cn("text-center text-[#184396]", className)}
    >
      <h2 className="mt-3 font-serif text-[76px] leading-none font-black tracking-[-.08em] italic">
        {title}
      </h2>
      <p className="text-sm font-medium">{subtitle}</p>
      <div className="mx-auto grid w-[360px] grid-cols-2 gap-2">
        {ITEMS.map((item) => (
          <div
            key={item.id}
            ref={(node) => {
              if (node) {
                cardRefs.current.set(item.id, node);
              } else {
                cardRefs.current.delete(item.id);
              }
            }}
            className="h-[166px] rounded-full"
            style={{ background: match?.id === item.id ? light : undefined }}
          >
            <Fruit item={item} />
          </div>
        ))}
      </div>
    </div>
  );
};

export const CircleToSearchControls = ({
  className,
  children,
  ...props
}: ComponentProps<"div">) => {
  const { accent, searchMode, light, reset, dispatch } = useCircleToSearch();

  return (
    <div
      {...props}
      data-slot="circle-to-search-controls"
      className={cn("absolute inset-x-0 bottom-7 z-40 flex justify-center", className)}
    >
      {children ?? (
        <SearchToggle
          accent={accent}
          active={searchMode}
          light={light}
          onToggle={() => {
            if (searchMode) {
              reset();
            } else {
              dispatch({ type: "enter" });
            }
          }}
        />
      )}
    </div>
  );
};
