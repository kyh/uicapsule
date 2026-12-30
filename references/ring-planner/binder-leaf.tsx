import { cn } from "cn";
import { createContext, memo, use, useCallback, useMemo } from "react";
import type { ReactNode } from "react";

import { leafKey, sliceEdges } from "./leaf-engine";
import type { LeafEngine } from "./leaf-engine";

export type BinderSide = "left" | "right";

/** Draws one page. `live` is false for the copies that ride on a turning leaf. */
export type RenderPage = (stop: number, side: BinderSide, live: boolean) => ReactNode;

export const ringTops = (count: number, height: number) => {
  const space = (height - 80 - 24 * count) / (count + 1);

  return Array.from({ length: count }, (_, index) => 40 + space * (index + 1) + 24 * index + 12);
};

interface SheetContextValue {
  height: number;
  rings: number;
  width: number;
}

export const SheetContext = createContext<SheetContextValue>({ height: 700, rings: 6, width: 500 });

export const Sheet = ({ children, side }: { children: ReactNode; side: BinderSide }) => {
  const { height, rings, width } = use(SheetContext);
  const left = side === "left";

  return (
    <div
      data-slot="binder-sheet"
      className={cn(
        "absolute inset-y-0 overflow-hidden",
        left
          ? "rounded-l bg-[linear-gradient(to_right,var(--paper)_85%,var(--paper-turn)_95%,var(--paper-fold)_100%)]"
          : "rounded-r-xl bg-[linear-gradient(to_left,var(--paper)_85%,var(--paper-turn)_95%,var(--paper-fold)_100%)]",
      )}
      style={{ height, width }}
    >
      {children}
      {ringTops(rings, height).map((top) => (
        <span
          key={top}
          aria-hidden
          className={cn(
            "absolute size-3.5 -translate-y-1/2 rounded-full bg-[color-mix(in_srgb,var(--desk)_88%,#6b635c)] shadow-[inset_2px_2px_4px_rgba(0,0,0,0.2),inset_-1px_-1px_2px_rgba(255,255,255,0.5)]",
            left ? "right-[19px]" : "left-[19px]",
          )}
          style={{ top }}
        />
      ))}
    </div>
  );
};

const Shades = ({ face }: { face: "back" | "front" }) => (
  <>
    <span data-shade={face} className="absolute inset-0 bg-[#5c4433] opacity-0" />
    <span
      data-shade={face}
      className={cn(
        "absolute inset-0 from-[#5c4433] to-transparent opacity-0",
        face === "front" ? "bg-linear-to-l" : "bg-linear-to-r",
      )}
    />
  </>
);

interface LeafProps {
  a: number;
  b: number;
  engine: LeafEngine;
  renderPage: RenderPage;
  slices: number;
}

export const Leaf = memo(({ a, b, engine, renderPage, slices }: LeafProps) => {
  const { height, width } = use(SheetContext);
  const edges = useMemo(() => sliceEdges(width, slices), [slices, width]);

  const register = useCallback(
    (node: HTMLDivElement | null) => {
      engine.register(leafKey(a, b), node);
    },
    [a, b, engine],
  );

  const front = <Sheet side="right">{renderPage(a, "right", false)}</Sheet>;
  const back = <Sheet side="left">{renderPage(b, "left", false)}</Sheet>;

  return (
    <div
      ref={register}
      aria-hidden
      inert
      data-slot="binder-leaf"
      className="absolute left-0 top-0 [transform-style:preserve-3d]"
    >
      {edges.slice(0, -1).map((from, index) => {
        const to = edges[index + 1] ?? width;
        const span = to - from + (index === slices - 1 ? 0 : 3);

        return (
          <div
            key={from}
            data-slice
            className="absolute left-0 top-0 origin-top-left will-change-transform [transform-style:preserve-3d]"
            style={{ height, width: span }}
          >
            <div className="absolute inset-0 overflow-hidden [backface-visibility:hidden]">
              <div className="absolute inset-y-0" style={{ left: -from, width }}>
                {front}
              </div>
              <Shades face="front" />
            </div>
            <div className="absolute inset-0 overflow-hidden [backface-visibility:hidden] [transform:rotateY(180deg)]">
              <div className="absolute inset-y-0" style={{ left: from + span - width, width }}>
                {back}
              </div>
              <Shades face="back" />
            </div>
          </div>
        );
      })}
    </div>
  );
});

Leaf.displayName = "Leaf";
