"use client";

import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { noop } from "@tanstack/react-query";

import { startPageDraw } from "#/lib/page-draw/start.ts";

const HIDE_UNTIL_DRAWN_SCRIPT = `if(!matchMedia("(prefers-reduced-motion: reduce)").matches){var d=document.documentElement;d.dataset.draw="pending";setTimeout(function(){if(d.dataset.draw==="pending")d.dataset.draw="late"},4000)}`;

const Drawing = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => (canvasRef.current === null ? noop : startPageDraw(canvasRef.current)), []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="text-muted-foreground pointer-events-none fixed inset-0 z-50 hidden size-full font-mono print:hidden!"
    />
  );
};

/** Draws everything on screen as a dotted wireframe, then reveals it. Plays on a full page load, never on a client navigation. */
export const PageDraw = ({ children }: { children: ReactNode }) => (
  <>
    <script
      // oxlint-disable-next-line react/no-danger -- a constant that must run before first paint
      dangerouslySetInnerHTML={{ __html: HIDE_UNTIL_DRAWN_SCRIPT }}
    />
    <div data-draw-page>{children}</div>
    <Drawing />
  </>
);
