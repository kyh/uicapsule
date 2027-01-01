"use client";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

const noop = () => null;

/** The gallery's grid: every tile is one size, so nothing moves as controls mount. */
export const TILE_GRID =
  "isolate -mr-px grid grid-flow-dense auto-rows-[320px] grid-cols-[repeat(auto-fill,minmax(min(100%,max(270px,24%)),1fr))]";

const SETTLE = 140;

/** Whether an element is on screen or about to be, and stayed: one flicked past never counts. */
export const useNear = (ref: RefObject<HTMLElement | null>) => {
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!ref.current) {
      return noop;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const inside = entries.at(-1)?.isIntersecting ?? false;

        clearTimeout(timer);
        timer = setTimeout(
          () => {
            setNear(inside);
          },
          inside ? SETTLE : 0,
        );
      },
      { root: document, rootMargin: "25% 0px" },
    );

    observer.observe(ref.current);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [ref]);

  return near;
};

const CopyInstall = ({ item, title }: { item: string; title: string }) => {
  const command = `npx shadcn@latest add @uicapsule/finkelman-ui/${item}`;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return noop;
    }

    const timer = setTimeout(() => {
      setCopied(false);
    }, 1600);

    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  const copy = async () => {
    await navigator.clipboard.writeText(command);
    setCopied(true);
  };

  return (
    <button
      type="button"
      title={command}
      aria-label={copied ? "Copied" : `Copy the install command for ${title}`}
      className="relative grid size-5 shrink-0 cursor-pointer place-items-center opacity-50 transition-opacity after:absolute after:-inset-2.5 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
      onClick={() => {
        void copy();
      }}
    >
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="size-4 fill-none stroke-current stroke-[1.5]"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {copied ? (
          <path d="m3 8.5 3.5 3.5L13 4.5" />
        ) : (
          <>
            <rect x="5.5" y="5.5" width="8" height="8" rx="1.75" />
            <path d="M10.5 3.2A1.75 1.75 0 0 0 9 2.5H4.25A1.75 1.75 0 0 0 2.5 4.25V9c0 .6.3 1.15.7 1.5" />
          </>
        )}
      </svg>
    </button>
  );
};

/** One control in the gallery: the control, its name and a button that copies its install command. */
export const FinkelmanTile = ({
  title,
  item,
  tall = false,
  turns = false,
  children,
}: {
  title: string;
  /** `<set>/<control>`, as the install command names it. Left out for a control with no install. */
  item?: string;
  /** Takes two rows, for a control drawn much taller than the rest. */
  tall?: boolean;
  /** Its caption turns with the page while a Hang Time control is held in mid-air. */
  turns?: boolean;
  children: ReactNode;
}) => {
  const tile = useRef<HTMLElement>(null);
  const near = useNear(tile);

  return (
    <section
      ref={tile}
      data-slot="finkelman-tile"
      aria-label={title}
      className={cn(
        "flex min-w-0 flex-col border-r border-b border-current/12",
        tall ? "row-span-2" : "",
      )}
    >
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center px-5 pt-5">
        {near ? children : null}
      </div>
      <div
        className="flex items-center justify-between gap-4 px-5 py-3.5"
        data-hang-stage={turns ? "" : undefined}
      >
        <h3 className="font-sans text-[13px] leading-5 font-medium">{title}</h3>
        {item === undefined ? null : <CopyInstall item={item} title={title} />}
      </div>
    </section>
  );
};
