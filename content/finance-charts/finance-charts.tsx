"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { cn } from "cn";

import { CHARTS } from "./charts";
import { ChartCell } from "./lib/kit";

const noop = () => null;

const YIELD_MS = 3000;

/**
 * Sixty-two dashboard cards in a masonry wall. Each card springs in and mounts
 * its chart only once it scrolls into view, so the wall reads as a stream of
 * entrances; the wall drifts on its own and yields to any hover or scroll.
 */
interface FinanceChartsProps {
  autoScroll?: boolean;
  /** Wall backdrop behind the cards. */
  background?: string;
  /** Minimum masonry column width in px; the wall fits as many as it can. */
  columnWidth?: number;
  /** Space between cards, across and down, in px. */
  gap?: number;
  /** Auto-scroll drift in px per second. */
  speed?: number;
}

export const FinanceCharts = ({
  autoScroll = true,
  background = "#f3f4f7",
  columnWidth = 340,
  gap = 16,
  speed = 42,
  className,
  style,
  ...props
}: FinanceChartsProps & Omit<ComponentProps<"div">, keyof FinanceChartsProps | "ref">) => {
  const scroller = useRef<HTMLDivElement>(null);
  const hovered = useRef(false);
  const holdUntil = useRef(0);

  const release = () => {
    holdUntil.current = Math.min(holdUntil.current, performance.now() + YIELD_MS);
  };

  useEffect(() => {
    const el = scroller.current;

    if (!el || !autoScroll || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return noop;
    }

    let raf = 0;
    let last = performance.now();
    let yieldUntil = 0;
    let y = el.scrollTop;
    let written = el.scrollTop;

    const step = (t: number) => {
      const dt = Math.min(64, t - last);
      last = t;

      if (Math.abs(el.scrollTop - written) > 1) {
        yieldUntil = t + YIELD_MS;
      }

      const end = el.scrollHeight - el.clientHeight;

      if (hovered.current || t < holdUntil.current || t < yieldUntil || y >= end - 1) {
        y = el.scrollTop;
      } else {
        y += (speed * dt) / 1000;
        el.scrollTop = y;
      }

      written = el.scrollTop;
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
    };
  }, [autoScroll, speed]);

  return (
    <div
      data-slot="finance-charts"
      className={cn(
        "size-full overflow-y-auto [font-family:Inter,ui-sans-serif,system-ui,sans-serif] [scrollbar-width:none]",
        className,
      )}
      style={{ background, ...style }}
      {...props}
      ref={scroller}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse") {
          hovered.current = true;
        }
      }}
      onPointerLeave={() => {
        hovered.current = false;
        release();
      }}
      onPointerDown={() => {
        holdUntil.current = Infinity;
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div className="mx-auto max-w-[1680px] px-4 py-6" style={{ columnGap: gap, columnWidth }}>
        {CHARTS.map(({ id, Chart }) => (
          <ChartCell key={id} id={id} gap={gap}>
            <Chart />
          </ChartCell>
        ))}
      </div>
    </div>
  );
};
