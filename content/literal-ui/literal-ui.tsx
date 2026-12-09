"use client";

import { Tabs } from "@base-ui/react/tabs";
import { cva } from "class-variance-authority";
import { cn } from "cn";
import type { ComponentProps } from "react";
import { useEffect, useRef, useState } from "react";

import { MONO, mergeRefs } from "./literal-core";
import { PortalContext, PUNS, PunPage, TITLES, isPun } from "./literal-pages";
import type { Pun } from "./literal-pages";
import { LiteralToastProvider, LiteralToaster } from "./literal-toaster";

const themeVariants = cva(
  "@container/literal relative flex min-h-full flex-col bg-[var(--literal-bg)] text-[var(--literal-ink)] antialiased",
  {
    defaultVariants: { theme: "light" },
    variants: {
      theme: {
        dark: "[--literal-bg:#111113] [--literal-canvas:#161618] [--literal-char-rim:#8a726a] [--literal-danger:#ff7a66] [--literal-dim-edge:#2c2c30] [--literal-dim:#3a3a3f] [--literal-dot:rgb(255_255_255/0.07)] [--literal-focus:#a1a1aa] [--literal-ghost:0.2] [--literal-ink:#f4f4f5] [--literal-line:rgb(255_255_255/0.1)] [--literal-muted:#9a9aa5] [--literal-shadow-tight:rgb(0_0_0/0.45)] [--literal-shadow:rgb(0_0_0/0.6)] [--literal-steam:#71717a] [--literal-surface:#1c1c1f] [color-scheme:dark]",
        light:
          "[--literal-bg:#fbfbf9] [--literal-canvas:#f4f4f1] [--literal-danger:#c93a24] [--literal-dot:rgb(24_24_27/0.09)] [--literal-focus:#71717a] [--literal-ink:#18181b] [--literal-line:rgb(24_24_27/0.1)] [--literal-muted:#5f5f6a] [--literal-surface:#ffffff] [color-scheme:light]",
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

const Mark = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-6">
    <rect x={2} y={4} width={20} height={17} rx={6} fill="#DCAB68" />
    <rect x={2} y={3} width={20} height={17} rx={6} fill="#EDC88C" />
    <rect x={5} y={6} width={14} height={11} rx={4} fill="#FAF0DA" />
  </svg>
);

interface LiteralUiOwnProps {
  page?: Pun;
  tour?: boolean;
  theme?: Theme;
}

type LiteralUiProps = Omit<ComponentProps<"div">, keyof LiteralUiOwnProps | "children"> &
  LiteralUiOwnProps;

const LiteralUi = ({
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
      }
    };

    const key = (event: KeyboardEvent) => {
      if (event.isTrusted) {
        touchedAt.current = performance.now();
        keyboarding.current = true;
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

    const settle = () => {
      const focused = document.activeElement;

      if (idle() && focused instanceof HTMLElement && rootRef.current?.contains(focused) === true) {
        focused.blur();
      }
    };

    for (const [at, selector] of tour ? TOUR[current] : []) {
      timers.push(
        setTimeout(() => {
          const target = idle() ? rootRef.current?.querySelector(selector) : null;

          if (target instanceof HTMLElement) {
            target.dispatchEvent(
              new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, view: window }),
            );
            timers.push(setTimeout(settle, 220), setTimeout(settle, 520));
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

  return (
    <div
      data-slot="literal-ui"
      data-theme={lights ? "light" : "dark"}
      className={cn(themeVariants({ theme: lights ? "light" : "dark" }), className)}
      {...props}
      ref={mergeRefs(rootRef, props.ref)}
    >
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
            className="flex flex-1 flex-col @[44rem]/literal:grid @[44rem]/literal:grid-cols-[13rem_minmax(0,1fr)] @[44rem]/literal:grid-rows-[auto_1fr]"
          >
            <header className="flex h-13 items-center gap-2.5 border-b border-[var(--literal-line)] px-4 @[44rem]/literal:col-span-2 @[44rem]/literal:px-5">
              <Mark />
              <span className={cn(MONO, "text-sm font-semibold tracking-tight")}>literal/ui</span>
              <span className="rounded-full border border-[var(--literal-line)] px-2 py-0.5 text-[11px] text-[var(--literal-muted)]">
                v0.1
              </span>
              <span className="ml-auto hidden text-xs text-[var(--literal-muted)] @md/literal:inline">
                Components, taken literally
              </span>
            </header>
            <nav
              aria-label="Components"
              className="border-b border-[var(--literal-line)] @[44rem]/literal:border-r @[44rem]/literal:border-b-0"
            >
              <p className="hidden px-5 pt-6 pb-2 text-[11px] font-medium tracking-wider text-[var(--literal-muted)] uppercase @[44rem]/literal:block">
                Components
              </p>
              <Tabs.List
                ref={listRef}
                className="relative flex gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,#000_0.75rem,#000_calc(100%-2rem),transparent)] @[44rem]/literal:[mask-image:none] @[44rem]/literal:flex-col @[44rem]/literal:overflow-visible @[44rem]/literal:py-0"
              >
                <Tabs.Indicator className="absolute top-0 left-0 h-(--active-tab-height) w-(--active-tab-width) translate-x-(--active-tab-left) translate-y-(--active-tab-top) rounded-lg bg-[var(--literal-ink)]/[0.07] transition-[translate,width,height] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none" />
                {PUNS.map((item) => (
                  <Tabs.Tab
                    key={item}
                    value={item}
                    data-value={item}
                    className="relative shrink-0 rounded-lg px-3 py-1.5 text-left text-sm text-[var(--literal-muted)] outline-hidden transition-colors select-none hover:text-[var(--literal-ink)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-[var(--literal-focus)] data-active:font-medium data-active:text-[var(--literal-ink)]"
                  >
                    {TITLES[item]}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </nav>
            <main className="min-w-0">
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
    </div>
  );
};

export { LiteralUi };

export type { LiteralUiProps };
