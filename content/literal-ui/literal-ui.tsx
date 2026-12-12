"use client";

import { useMemo, createContext, use, useEffect, useRef, useState } from "react";
import type { RefObject, ComponentProps } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { cva } from "class-variance-authority";
import { cn } from "cn";
import { mergeRefs } from "./literal-core";
import { PortalContext, PUNS, PunPage, TITLES, isPun } from "./literal-pages";
import type { Pun } from "./literal-pages";
import { LiteralToastProvider, LiteralToaster } from "./literal-toaster";

const themeVariants = cva(
  "@container/literal relative mx-auto flex w-full min-h-full bg-[repeating-linear-gradient(110deg,transparent_0_4px,#69361308_4px_5px)] flex-col bg-[var(--literal-bg)] text-[var(--literal-ink)] antialiased",
  {
    defaultVariants: { theme: "light" },
    variants: {
      theme: {
        dark: "[--literal-bg:#2d2537] [--literal-canvas:#251e2b] [--literal-char-rim:#8a726a] [--literal-danger:#ff7a66] [--literal-dim-edge:#2c2c30] [--literal-dim:#3a3a3f] [--literal-dot:rgb(255_255_255/0.07)] [--literal-focus:#a1a1aa] [--literal-ghost:0.2] [--literal-ink:#f4f4f5] [--literal-line:rgb(255_255_255/0.1)] [--literal-muted:#9a9aa5] [--literal-shadow-tight:rgb(0_0_0/0.45)] [--literal-shadow:rgb(0_0_0/0.6)] [--literal-steam:#71717a] [--literal-surface:#1c1c1f] [color-scheme:dark]",
        light:
          "[--literal-bg:#ffe6aa] [--literal-canvas:#fff8df] [--literal-danger:#c93a24] [--literal-dot:rgb(24_24_27/0.09)] [--literal-focus:#71717a] [--literal-ink:#38281d] [--literal-line:rgb(92_59_18/0.26)] [--literal-muted:#755037] [--literal-surface:#ffffff] [color-scheme:light]",
      },
    },
  },
);

type Theme = "light" | "dark";

const TOUR = {
  button: [
    [400, '[data-tour="button-secondary"]'],
    [1400, '[data-tour="button-primary"]'],
  ],
  container: [
    [500, '[data-tour="container-sm"]'],
    [1300, '[data-tour="container-lg"]'],
    [2100, '[data-tour="container-md"]'],
  ],
  cookie: [
    [500, '[data-tour="cookie-necessary"]'],
    [2200, '[data-tour="cookie-manage"]'],
  ],
  menu: [
    [300, '[data-tour="menu-meatballs"]'],
    [1500, '[data-slot="literal-menu-item"][data-label="Pause orders"]'],
    [2000, '[data-tour="menu-hamburger"]'],
    [3200, '[data-slot="literal-menu-item"][data-label="Desserts"]'],
  ],
  spinner: [
    [300, '[data-tour="spinner-api"]'],
    [700, '[data-tour="spinner-api"]'],
    [1100, '[data-tour="spinner-api"]'],
    [1500, '[data-tour="spinner-web"]'],
  ],
  switch: [
    [400, '[data-tour="switch-lights"]'],
    [1200, '[data-tour="switch-porch"]'],
    [2100, '[data-tour="switch-lights"]'],
  ],
  toast: [
    [300, '[data-tour="toast-default"]'],
    [850, '[data-tour="toast-success"]'],
    [1400, '[data-tour="toast-error"]'],
  ],
} satisfies Record<Pun, readonly (readonly [number, string])[]>;

const DWELL = {
  button: 2800,
  container: 3000,
  cookie: 3400,
  menu: 4200,
  spinner: 4200,
  switch: 3000,
  toast: 2600,
} satisfies Record<Pun, number>;

const WIDE = 704;

const IDLE_AFTER_TOUCH = 6000;

const labels = {
  toast: ["#ffb17f", "M3 11C-1 5 5 2 12 2S25 5 21 11V21H3Z"],
  switch: ["#aae5ef", "M5 2H19V22H5ZM9 7H15V16H9Z"],
  button: ["#f19aaa", "M2 12a10 10 0 1 1 20 0a10 10 0 0 1-20 0M9 9l6 6M15 9l-6 6"],
  menu: ["#b1dc8b", "M2 10Q2 3 12 3Q22 3 22 10ZM2 14H22M2 17H22Q21 22 12 22Q3 22 2 17"],
  cookie: ["#ffd96d", "M22 12A10 10 0 1 1 12 2Q11 7 16 7Q16 13 22 12ZM7 10h1m4 6h1m-5 1h1"],
  spinner: [
    "#c6bbf8",
    "M7 9C4 -2 20 -2 17 9C30 12 20 27 12 18C3 26 -5 12 7 9ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  ],
  container: ["#ffb6a7", "M2 5H22V19H2ZM7 8V16M12 8V16M17 8V16"],
} as const;

interface LiteralUiOwnProps {
  page?: Pun;
  tour?: boolean;
  theme?: Theme;
}

type LiteralUiProps = Omit<ComponentProps<"div">, keyof LiteralUiOwnProps> & LiteralUiOwnProps;

const LiteralUiContext = createContext<{
  lights: boolean;
  listRef: RefObject<HTMLDivElement | null>;
  setLights: (value: boolean) => void;
} | null>(null);

const useLiteralUi = () => {
  const context = use(LiteralUiContext);

  if (!context) {
    throw new Error("LiteralUi parts must be used within LiteralUi.");
  }

  return context;
};

const LiteralUi = ({
  children,
  className,
  page = "toast",
  tour = true,
  theme = "light",
  ...props
}: LiteralUiProps) => {
  const [current, setCurrent] = useState<Pun>(page);
  const [shownPage, setShownPage] = useState(page);
  const [lights, setLights] = useState(theme === "light");
  const [shownTheme, setShownTheme] = useState(theme);
  const [shownTour, setShownTour] = useState(tour);
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  const [wide, setWide] = useState(true);
  const [driving, setDriving] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const touchedAt = useRef(Number.NEGATIVE_INFINITY);
  const keyboarding = useRef(false);

  if (page !== shownPage) {
    setShownPage(page);
    setCurrent(page);
  }

  if (theme !== shownTheme) {
    setShownTheme(theme);
    setLights(theme === "light");
  }

  if (tour !== shownTour) {
    setShownTour(tour);

    if (!tour) {
      setCurrent(page);
      setLights(theme === "light");
      setDriving(false);
    }
  }

  useEffect(() => {
    const root = rootRef.current;

    const observer = new ResizeObserver(([entry]) => {
      setWide((entry?.contentRect.width ?? WIDE) >= WIDE);
    });

    if (root !== null) {
      observer.observe(root);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector(`[data-value="${current}"]`);

    if (wide || list === null || !(tab instanceof HTMLElement)) {
      return;
    }

    list.scrollTo({
      behavior: "smooth",
      left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2,
    });
  }, [current, wide]);

  useEffect(() => {
    const root = rootRef.current;

    const pointer = (event: PointerEvent) => {
      if (event.isTrusted) {
        touchedAt.current = performance.now();
        keyboarding.current = false;
        setDriving(false);
      }
    };

    const key = (event: KeyboardEvent) => {
      if (event.isTrusted) {
        touchedAt.current = performance.now();
        keyboarding.current = true;
        setDriving(false);
      }
    };

    const hover = (event: PointerEvent) => {
      if (event.isTrusted && event.pointerType === "mouse") {
        touchedAt.current = performance.now();
      }
    };

    root?.addEventListener("pointerdown", pointer);
    root?.addEventListener("pointermove", hover);
    root?.addEventListener("keydown", key);

    return () => {
      root?.removeEventListener("pointerdown", pointer);
      root?.removeEventListener("pointermove", hover);
      root?.removeEventListener("keydown", key);
    };
  }, []);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    const idle = () => {
      const root = rootRef.current;
      const parked = keyboarding.current && root?.contains(document.activeElement) === true;

      return !parked && performance.now() - touchedAt.current > IDLE_AFTER_TOUCH;
    };

    for (const [at, selector] of tour ? TOUR[current] : []) {
      timers.push(
        setTimeout(() => {
          const target = idle() ? rootRef.current?.querySelector(selector) : null;

          if (target instanceof HTMLElement) {
            setDriving(true);
            target.dispatchEvent(
              new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, view: window }),
            );
          }
        }, at),
      );
    }

    const advance = () => {
      if (idle()) {
        setCurrent((now) => PUNS[(PUNS.indexOf(now) + 1) % PUNS.length] ?? "toast");
      } else {
        timers.push(setTimeout(advance, 1000));
      }
    };

    if (tour) {
      timers.push(setTimeout(advance, DWELL[current]));
    }

    return () => {
      for (const timer of timers) {
        clearTimeout(timer);
      }
    };
  }, [tour, current]);

  const context = useMemo(() => ({ lights, listRef, setLights }), [lights, listRef, setLights]);

  return (
    <div
      {...props}
      data-slot="literal-ui"
      data-theme={lights ? "light" : "dark"}
      data-driving={driving ? "" : undefined}
      className={cn(
        themeVariants({ theme: lights ? "light" : "dark" }),
        "[&[data-driving]_*:focus-visible]:outline-hidden",
        className,
      )}
      ref={mergeRefs(rootRef, props.ref)}
    >
      <LiteralUiContext value={context}>
        <LiteralToastProvider limit={3} timeout={4000}>
          <PortalContext value={portal}>
            <Tabs.Root
              value={current}
              orientation={wide ? "vertical" : "horizontal"}
              onValueChange={(value) => {
                if (isPun(value)) {
                  setCurrent(value);
                }
              }}
              className="mx-auto flex w-full max-w-[71rem] flex-1 flex-col p-2 @[44rem]/literal:grid @[44rem]/literal:grid-cols-[11rem_minmax(0,1fr)] @[44rem]/literal:grid-rows-[auto_1fr] @[44rem]/literal:p-6"
            >
              {children ?? (
                <>
                  <LiteralUiHeader />
                  <LiteralUiNavigation />
                  <LiteralUiPages />
                </>
              )}
            </Tabs.Root>
          </PortalContext>
          <div ref={setPortal} data-slot="literal-ui-portal" />
          {portal !== null && (
            <LiteralToaster
              container={portal}
              className="@[44rem]/literal:right-6 @[44rem]/literal:bottom-6 @[44rem]/literal:left-auto @[44rem]/literal:translate-x-0"
            />
          )}
        </LiteralToastProvider>
      </LiteralUiContext>
    </div>
  );
};

export { LiteralUi };

export type { LiteralUiProps };

export const LiteralUiHeader = ({ className, children, ...props }: ComponentProps<"header">) => (
  <header
    {...props}
    data-slot="literal-ui-header"
    className={cn("flex items-center gap-4 px-3 py-4 @[44rem]/literal:col-span-2", className)}
  >
    {children ?? (
      <>
        <span className="-rotate-3 rounded-lg border-2 border-[#432613] bg-[#f8532f] px-3 py-1 font-serif text-3xl leading-none font-black tracking-tight text-[#fff7df] italic shadow-[2px_3px_0_#432613]">
          literal/ui
        </span>
        <span className="rotate-1 text-sm font-bold">A field guide to components</span>
      </>
    )}
  </header>
);

export const LiteralUiNavigation = ({
  className,
  ...props
}: Omit<ComponentProps<"nav">, "children">) => {
  const { listRef } = useLiteralUi();

  return (
    <nav
      {...props}
      data-slot="literal-ui-navigation"
      aria-label="Components"
      className={cn("@[44rem]/literal:pt-10", className)}
    >
      <Tabs.List
        ref={listRef}
        className="relative flex gap-2 overflow-x-auto px-2 py-3 [scrollbar-width:none] @[44rem]/literal:flex-col @[44rem]/literal:overflow-visible"
      >
        {PUNS.map((item) => (
          <Tabs.Tab
            key={item}
            value={item}
            data-value={item}
            style={{ backgroundColor: labels[item][0] }}
            className="relative flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border-2 border-[#482e22] px-3 py-3 text-left text-sm font-bold text-[#392414] shadow-[0_3px_0_#482e22] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 data-active:-rotate-3 data-active:-translate-y-1 data-active:shadow-[0_5px_0_#482e22] motion-reduce:transition-none @[44rem]/literal:-mr-5 @[44rem]/literal:pl-5 @[44rem]/literal:data-active:-translate-x-4"
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="size-6 -rotate-6"
              fill="#fff6d9"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={labels[item][1]} />
            </svg>
            {TITLES[item]}
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </nav>
  );
};

export const LiteralUiPages = ({
  className,
  ...props
}: Omit<ComponentProps<"main">, "children">) => {
  const { lights, setLights } = useLiteralUi();

  return (
    <main
      {...props}
      data-slot="literal-ui-pages"
      className={cn(
        "relative min-w-0 rounded-xl border-2 border-[#533425] bg-[var(--literal-canvas)] shadow-[0_4px_0_#d8c29a,0_6px_0_#533425,0_14px_28px_#52260825] @[44rem]/literal:pl-5",
        className,
      )}
    >
      <div
        aria-hidden
        className="absolute top-9 -left-3 hidden h-[calc(100%-4rem)] flex-col justify-around @[44rem]/literal:flex"
      >
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <span
            key={n}
            className="h-3 w-8 rounded-full border border-[#432b20] bg-linear-to-b from-gray-400 via-white to-gray-700 shadow-[2px_2px_0_#432b20]"
          />
        ))}
      </div>
      {PUNS.map((item) => (
        <Tabs.Panel
          key={item}
          value={item}
          tabIndex={-1}
          className="mx-auto w-full max-w-[54rem] px-4 pt-6 pb-24 outline-hidden @[44rem]/literal:px-10 @[44rem]/literal:pt-9"
        >
          <PunPage pun={item} lights={lights} onLightsChange={setLights} />
        </Tabs.Panel>
      ))}
    </main>
  );
};
