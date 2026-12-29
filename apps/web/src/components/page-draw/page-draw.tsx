"use client";

import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { noop } from "#/lib/noop.ts";

import { startPageDraw } from "./start.ts";

const HIDE_UNTIL_DRAWN_SCRIPT = `if(!matchMedia("(prefers-reduced-motion: reduce)").matches){var d=document.documentElement;d.dataset.draw="pending";setTimeout(function(){if(d.dataset.draw==="pending")d.dataset.draw="late"},4000)}`;

const Drawing = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => (canvasRef.current === null ? noop : startPageDraw(canvasRef.current)), []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="text-muted-foreground pointer-events-none fixed inset-0 z-50 hidden size-full font-mono"
      data-page-draw
    />
  );
};

/** Draws everything on screen as a dotted wireframe, then reveals it: the whole page on a full load, and below the header when a client navigation has to load. */
export const PageDraw = ({ children }: { children: ReactNode }) => (
  <>
    <script
      // oxlint-disable-next-line react/no-danger -- a constant that must run before first paint
      dangerouslySetInnerHTML={{ __html: HIDE_UNTIL_DRAWN_SCRIPT }}
    />
    <div data-draw-page className="isolate">
      {children}
    </div>
    <Drawing />
  </>
);
