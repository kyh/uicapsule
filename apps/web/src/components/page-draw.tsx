"use client";

import { Suspense, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { noop } from "@tanstack/react-query";

import { startPageDraw } from "#/lib/page-draw/start.ts";

const HIDE_UNTIL_DRAWN_SCRIPT = `if(!matchMedia("(prefers-reduced-motion: reduce)").matches){var d=document.documentElement;d.dataset.draw="pending";setTimeout(function(){if(d.dataset.draw==="pending")d.dataset.draw="late"},4000)}`;

const COMPONENT_WORKSPACE = "/ui";

const pageKey = (pathname: string) =>
  pathname.startsWith(`${COMPONENT_WORKSPACE}/`) ? COMPONENT_WORKSPACE : pathname;

const Drawing = () => {
  const page = pageKey(usePathname());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawnRef = useRef(new Set<string>());

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const drawn = drawnRef.current;

    if (canvas === null || drawn.has(page)) {
      return noop;
    }

    return startPageDraw({
      canvas,
      onFinish: () => {
        drawn.add(page);
      },
      wholePage: drawn.size === 0,
    });
  }, [page]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="text-muted-foreground pointer-events-none fixed inset-0 z-50 hidden size-full font-mono print:hidden!"
    />
  );
};

/** Draws everything on screen as a dotted wireframe, then reveals it: once per page, per visit. */
export const PageDraw = ({ children }: { children: ReactNode }) => (
  <>
    <script
      // oxlint-disable-next-line react/no-danger -- a constant that must run before first paint
      dangerouslySetInnerHTML={{ __html: HIDE_UNTIL_DRAWN_SCRIPT }}
    />
    <div data-draw-page>{children}</div>
    <Suspense>
      <Drawing />
    </Suspense>
  </>
);
