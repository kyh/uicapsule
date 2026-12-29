"use client";

import { useEffect, useImperativeHandle, useReducer, useRef } from "react";
import type { ComponentProps, RefObject } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Button } from "@base-ui/react/button";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Search, SlidersVertical, X } from "lucide-react";
import { AnimatePresence, MotionConfig, motion, useTransform } from "motion/react";
import { cn } from "cn";

import { GlassBody } from "./glass-body";
import { SEARCH_ITEMS, searchItems } from "./search-items";
import type { GlassSearchItem } from "./search-items";
import { useLiquid } from "./use-liquid";

export { GlassBody } from "./glass-body";

export type { GlassSearchItem } from "./search-items";

const MARGIN = 56;
const REM = 15;

interface SearchState {
  filters: boolean;
  focused: boolean;
  fresh: boolean;
  highlighted: string | null;
  open: boolean;
  query: string;
  room: number | null;
  scope: string | null;
}

const INITIAL: SearchState = {
  filters: false,
  focused: false,
  fresh: true,
  highlighted: null,
  open: false,
  query: "",
  room: null,
  scope: null,
};

const merge = (state: SearchState, change: Partial<SearchState>) => {
  const next = { ...state, ...change };

  if (next.open && !state.open) {
    return { ...next, fresh: true };
  }

  const same = next.query === state.query && next.scope === state.scope;

  return { ...next, fresh: next.fresh && same };
};

export interface GlassSearchActions {
  close: () => void;
  highlight: (index: number) => void;
  /** Stretches the pill and drops the results without taking focus. */
  open: () => void;
  type: (query: string) => void;
}

interface GlassSearchProps {
  actionsRef?: RefObject<GlassSearchActions | null>;
  /** Curved share of the corner radius, from 0 to 1. */
  bezel?: number;
  /** Spring bounce of the liquid, from 0 to 0.6. */
  bounce?: number;
  /** Splits red and blue at the rim, from 0 to 1. */
  dispersion?: number;
  /** Seconds the pill takes to stretch. */
  duration?: number;
  emptyLabel?: string;
  /** Blur behind the glass, in pixels. */
  frost?: number;
  /** Rim light while the search is active. */
  glowColor?: string;
  items?: GlassSearchItem[];
  /** Most results shown at once. */
  limit?: number;
  onSearchChange?: (query: string) => void;
  /** Called with the item that was clicked or entered. */
  onSearchSelect?: (item: GlassSearchItem) => void;
  placeholder?: string;
  /** How far the rim bends the backdrop, in pixels. */
  refraction?: number;
  /** Height of the pill in pixels, everything else scales with it. */
  size?: number;
  /** Colour poured into the glass. */
  tint?: string;
}

const isInPanel = (target: EventTarget | null) =>
  target instanceof Element && target.closest("[data-slot=glass-search-panel]") !== null;

const iconButton =
  "relative grid size-[2.4em] shrink-0 cursor-pointer place-items-center rounded-full text-white/60 outline-0 transition-[color,background-color,scale] duration-200 hover:bg-white/8 hover:text-white/95 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/80 active:scale-92 data-pressed:bg-white/12 data-pressed:text-white/95 [&_svg]:size-[1.2em]";

const MatchedLabel = ({ label, query }: { label: string; query: string }) => {
  const needle = query.trim().toLowerCase();
  const start = needle === "" ? -1 : label.toLowerCase().indexOf(needle);

  if (start === -1) {
    return label;
  }

  return (
    <>
      <span className="text-white/65">{label.slice(0, start)}</span>
      {label.slice(start, start + needle.length)}
      <span className="text-white/65">{label.slice(start + needle.length)}</span>
    </>
  );
};

/** A search pill that stretches on focus and lets its results fall out of the same sheet of glass. */
export const GlassSearch = ({
  actionsRef,
  bezel,
  bounce = 0.32,
  className,
  dispersion,
  duration = 0.5,
  emptyLabel = "Nothing here for",
  frost,
  glowColor,
  items = SEARCH_ITEMS,
  limit = 5,
  onSearchChange,
  onSearchSelect,
  placeholder = "Search commands, files...",
  refraction,
  size = 52,
  style,
  tint,
  ...props
}: GlassSearchProps & Omit<ComponentProps<"div">, keyof GlassSearchProps>) => {
  const [state, update] = useReducer(merge, INITIAL);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);

  const { filters, focused, fresh, highlighted, open, query, scope } = state;
  const room = state.room ?? size * 8.1;
  const unit = Math.min(size, room / 6.4);
  const expandedWidth = Math.min(room, unit * 8.1);
  const rowHeight = Math.round(unit * 0.8);
  const inset = Math.round(unit * 0.14);
  const gap = Math.round(unit * 0.2);
  const filterHeight = filters ? Math.round(unit * 0.74) : 0;

  const results = searchItems(items, query, scope).slice(0, limit);
  const scopes = [...new Set(items.map((item) => item.scope))];

  const current = Math.max(
    results.findIndex(({ id }) => id === highlighted),
    0,
  );

  const panelHeight = inset * 2 + filterHeight + Math.max(results.length, 1) * rowHeight;

  const { geometry, glow, reduced } = useLiquid({
    bounce,
    collapsedWidth: Math.min(unit * 5.75, expandedWidth),
    duration,
    expanded: focused || open,
    expandedWidth,
    gap,
    margin: MARGIN,
    open,
    panelHeight,
    pillHeight: unit,
  });

  const settling = fresh && !reduced;

  const left = useTransform(geometry, ({ center, pillWidth }) => center - MARGIN - pillWidth / 2);
  const right = useTransform(left, (value) => -value);

  const inputClip = useTransform(
    left,
    (value) => `inset(0 ${Math.max(value * 2, 0).toFixed(1)}px 0 0)`,
  );

  const panelClip = useTransform(
    geometry,
    ({ center, dropHeight, dropRadius, dropTop, dropWidth }) => {
      const top = dropTop - MARGIN - unit - gap;
      const side = center - MARGIN - dropWidth / 2;

      return `inset(${top.toFixed(1)}px ${side.toFixed(1)}px ${(panelHeight - top - dropHeight).toFixed(1)}px round ${dropRadius.toFixed(1)}px)`;
    },
  );

  useEffect(() => {
    const root = rootRef.current;

    if (!root) {
      return () => null;
    }

    const observer = new ResizeObserver(() => {
      update({ room: root.clientWidth });
    });

    observer.observe(root);

    return () => {
      observer.disconnect();
    };
  }, []);

  useImperativeHandle(actionsRef, () => ({
    close: () => {
      update({ open: false });
    },
    highlight: (index) => {
      update({ highlighted: results[index]?.id ?? null });
    },
    open: () => {
      update({ highlighted: null, open: true });
    },
    type: (next) => {
      update({ highlighted: null, query: next });
    },
  }));

  const search = (next: string) => {
    update({ highlighted: null, query: next });
    onSearchChange?.(next);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-slot="glass-search"
        className={cn("relative w-full text-white/95 antialiased", className)}
        {...props}
        ref={rootRef}
        style={{ ...style, fontSize: (unit * REM) / 52, height: unit, maxWidth: size * 8.1 }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            update({ focused: false });
          }
        }}
        onFocus={() => {
          update({ focused: true });
        }}
      >
        <GlassBody
          bezel={bezel}
          dispersion={dispersion}
          frost={frost}
          geometry={geometry}
          glow={glow}
          glowColor={glowColor}
          refraction={refraction}
          tint={tint}
          style={{
            height: unit + gap + panelHeight + MARGIN * 2,
            left: -MARGIN,
            top: -MARGIN,
            width: expandedWidth + MARGIN * 2,
          }}
        />

        <Autocomplete.Root
          items={items}
          filteredItems={results}
          value={query}
          open={open}
          openOnInputClick
          autoHighlight="always"
          itemToStringValue={(item: GlassSearchItem) => item.label}
          onItemHighlighted={(item) => {
            if (item) {
              update({ highlighted: item.id });
            }
          }}
          onOpenChange={(next, { reason }) => {
            update({ open: next });

            if (reason === "item-press" || reason === "escape-key") {
              inputRef.current?.focus();
            }
          }}
          onValueChange={search}
        >
          <Autocomplete.InputGroup className="relative flex h-full items-center">
            <motion.div style={{ x: left }} className="flex shrink-0 items-center pl-[0.55em]">
              <Toggle
                aria-label="Filters"
                pressed={filters}
                onPressedChange={(pressed) => {
                  update({ filters: pressed, open: true, scope: null });
                  inputRef.current?.focus();
                }}
                className={iconButton}
              >
                <SlidersVertical />
              </Toggle>
              <span
                aria-hidden
                className="mx-[0.27em] h-[1.35em] w-px bg-linear-to-b from-transparent via-white/20 to-transparent"
              />
            </motion.div>
            <motion.div style={{ clipPath: inputClip, x: left }} className="h-full min-w-0 flex-1">
              <Autocomplete.Input
                ref={inputRef}
                aria-label="Search"
                placeholder={placeholder}
                spellCheck={false}
                onKeyDown={(event) => {
                  const chip =
                    event.key === "Tab" && !event.shiftKey && open
                      ? chipsRef.current?.querySelector<HTMLElement>("button[tabindex='0']")
                      : null;

                  if (chip) {
                    event.preventDefault();
                    chip.focus();
                  }
                }}
                onFocus={({ relatedTarget }) => {
                  if (!isInPanel(relatedTarget)) {
                    update({ open: true });
                  }
                }}
                className="size-full bg-transparent px-[0.8em] text-white/95 caret-white outline-0 placeholder:text-white/60"
              />
            </motion.div>
            <motion.div style={{ x: right }} className="shrink-0 pr-[0.55em]">
              <Button
                aria-label={query === "" ? "Search" : "Clear search"}
                className={iconButton}
                onClick={() => {
                  search("");
                  inputRef.current?.focus();
                }}
              >
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={query === "" ? "search" : "clear"}
                    initial={{ filter: "blur(4px)", opacity: 0, scale: 0.5 }}
                    animate={{ filter: "blur(0px)", opacity: 1, scale: 1 }}
                    exit={{ filter: "blur(4px)", opacity: 0, scale: 0.5 }}
                    transition={{ bounce: 0, type: "spring", visualDuration: 0.25 }}
                  >
                    {query === "" ? <Search /> : <X />}
                  </motion.span>
                </AnimatePresence>
              </Button>
            </motion.div>
          </Autocomplete.InputGroup>

          <Autocomplete.Portal container={rootRef}>
            <Autocomplete.Positioner
              anchor={rootRef}
              align="start"
              side="bottom"
              sideOffset={gap}
              collisionAvoidance={{ align: "none", fallbackAxisSide: "none", side: "none" }}
              disableAnchorTracking
              className="z-10 outline-0"
              style={{ left: 0, position: "absolute", top: unit + gap, transform: "none" }}
            >
              <Autocomplete.Popup
                data-slot="glass-search-panel"
                className="outline-0 transition-opacity duration-150 data-ending-style:opacity-0"
                style={{ height: panelHeight, width: expandedWidth }}
              >
                <motion.div className="h-full" style={{ clipPath: panelClip, padding: inset }}>
                  {filters && (
                    <ToggleGroup
                      ref={chipsRef}
                      aria-label="Filter results"
                      onKeyDown={(event) => {
                        if (event.key === "Tab" && event.shiftKey) {
                          event.preventDefault();
                          inputRef.current?.focus();
                        }
                      }}
                      value={scope === null ? [] : [scope]}
                      onValueChange={(value: string[]) => {
                        update({ highlighted: null, scope: value[0] ?? null });
                      }}
                      className="flex items-start gap-[0.4em] px-[0.35em] pt-[0.2em]"
                      style={{ height: filterHeight }}
                    >
                      {scopes.map((name) => (
                        <Toggle
                          key={name}
                          value={name}
                          className="h-[1.9em] cursor-pointer rounded-full bg-white/8 px-[0.85em] text-[0.8em] text-white/80 outline-0 transition-[color,background-color,scale] duration-200 hover:bg-white/14 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/80 active:scale-95 data-pressed:bg-white/85 data-pressed:text-slate-900"
                        >
                          {name}
                        </Toggle>
                      ))}
                    </ToggleGroup>
                  )}
                  <div className="relative">
                    {results.length > 0 && (
                      <motion.span
                        aria-hidden
                        initial={{ opacity: 0, y: current * rowHeight }}
                        animate={{ opacity: 1, y: current * rowHeight }}
                        transition={{
                          bounce: 0.28,
                          opacity: { delay: settling ? duration * 0.95 : 0, duration: 0.25 },
                          type: "spring",
                          visualDuration: 0.28,
                        }}
                        className="absolute inset-x-0 top-0 rounded-full bg-white/13 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.35),inset_0_0_0_1px_rgba(255,255,255,0.06)]"
                        style={{ height: rowHeight }}
                      />
                    )}
                    <Autocomplete.List className="relative outline-0">
                      {results.map((item, index) => (
                        <Autocomplete.Item
                          key={item.id}
                          value={item}
                          onClick={() => {
                            onSearchSelect?.(item);
                          }}
                          className="cursor-pointer rounded-full outline-0 select-none"
                          style={{ height: rowHeight }}
                        >
                          <motion.span
                            className="flex h-full items-center gap-[0.8em] px-[1em]"
                            initial={{ filter: "blur(6px)", opacity: 0, y: -10 }}
                            animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
                            transition={{
                              bounce: 0,
                              delay: (settling ? 0.95 + index * 0.11 : index * 0.05) * duration,
                              type: "spring",
                              visualDuration: 0.35,
                            }}
                          >
                            <span className="grid shrink-0 place-items-center text-white/65 [&_svg]:size-[1.15em]">
                              {item.icon}
                            </span>
                            <span className="min-w-0 flex-1 truncate">
                              <MatchedLabel label={item.label} query={query} />
                            </span>
                            <span className="shrink-0 text-[0.8em] text-white/60 tabular-nums">
                              {item.hint}
                            </span>
                          </motion.span>
                        </Autocomplete.Item>
                      ))}
                    </Autocomplete.List>
                    <Autocomplete.Empty>
                      {results.length === 0 && (
                        <span
                          className="flex items-center truncate px-[1em] text-white/70"
                          style={{ height: rowHeight }}
                        >
                          {emptyLabel} “{query}”
                        </span>
                      )}
                    </Autocomplete.Empty>
                  </div>
                </motion.div>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      </div>
    </MotionConfig>
  );
};
