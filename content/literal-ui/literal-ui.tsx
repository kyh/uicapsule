"use client";

import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ComponentProps, ReactNode } from "react";
import { useEffect, useReducer, useRef, useState } from "react";

import { LiteralButton } from "./literal-button";
import { LiteralContainer } from "./literal-container";
import { LiteralCookie } from "./literal-cookie";
import { MONO, mergeRefs } from "./literal-core";
import { LiteralMenu } from "./literal-menu";
import { LiteralSpinner } from "./literal-spinner";
import { LiteralSwitch } from "./literal-switch";
import { LiteralToast } from "./literal-toast";

const PUNS = ["toast", "button", "menu", "cookie", "switch", "spinner", "container"] as const;

type Pun = (typeof PUNS)[number];

const TITLES = {
  button: "Button",
  container: "Container",
  cookie: "Cookie",
  menu: "Menu",
  spinner: "Spinner",
  switch: "Switch",
  toast: "Toast",
} satisfies Record<Pun, string>;

const LABELS = {
  button: ["primary", "secondary", "ghost"],
  container: ["sm", "md", "lg"],
  cookie: ["all", "necessary", "none"],
  menu: ["hamburger", "kebab", "meatballs"],
  spinner: ["slow", "normal", "fast"],
  switch: ["on", "off", "disabled"],
  toast: ["default", "success", "error"],
} as const satisfies Record<Pun, readonly [string, string, string]>;

const BEAT_BASE = 1.8;

const BEATS = {
  button: [
    [0.3, 0],
    [0.55, 1],
    [0.8, 2],
  ],
  container: [
    [0.3, 0],
    [0.55, 1],
    [0.8, 2],
  ],
  cookie: [
    [0.3, 0],
    [0.62, 0],
    [0.95, 1],
  ],
  menu: [
    [0.3, 0],
    [0.55, 1],
    [0.8, 2],
  ],
  spinner: [
    [0.3, 0],
    [0.75, 1],
  ],
  switch: [
    [0.3, 1],
    [0.62, 1],
    [0.95, 2],
  ],
  toast: [
    [0.3, 0],
    [0.52, 1],
    [0.74, 2],
  ],
} satisfies Record<Pun, readonly (readonly [number, number])[]>;

const cardVariants = cva(
  "@container flex w-full flex-col items-center justify-center text-[var(--literal-ink,#18181b)]",
  {
    defaultVariants: { size: "md" },
    variants: {
      size: {
        lg: "gap-[clamp(1.75rem,4.5cqw,3.5rem)]",
        md: "gap-[clamp(1.75rem,4cqw,3rem)]",
        sm: "gap-5",
      },
    },
  },
);

const objectVariants = cva("", {
  defaultVariants: { size: "md" },
  variants: {
    size: {
      lg: "size-[min(30cqw,24rem,36dvh)]",
      md: "size-[min(29cqw,19rem,32dvh)]",
      sm: "size-[4.25rem]",
    },
  },
});

const rowVariants = cva("grid w-fit auto-cols-fr grid-flow-col items-start justify-items-center", {
  defaultVariants: { size: "md" },
  variants: {
    size: { lg: "gap-[3cqw]", md: "gap-[2.5cqw]", sm: "gap-[2cqw]" },
  },
});

const labelVariants = cva(cn(MONO, "font-[450] text-[var(--literal-muted,#5f5f6a)]"), {
  defaultVariants: { size: "md" },
  variants: {
    size: {
      lg: "text-[clamp(0.8rem,2.7cqw,2rem)]",
      md: "text-[clamp(0.8rem,2.4cqw,1.75rem)]",
      sm: "text-xs",
    },
  },
});

const titleVariants = cva(cn(MONO, "font-semibold tracking-tight"), {
  defaultVariants: { size: "md" },
  variants: {
    size: {
      lg: "text-[clamp(1.75rem,6.5cqw,5rem)]",
      md: "text-[clamp(1.75rem,5.5cqw,4.75rem)]",
      sm: "text-xl",
    },
  },
});

type CardSize = NonNullable<VariantProps<typeof cardVariants>["size"]>;

type SetLabel = (slot: number, label: string) => void;

const SLOTS = {
  button: (object: string) =>
    LABELS.button.map((variant) => (
      <LiteralButton key={variant} className={object} variant={variant} />
    )),
  container: (object: string) =>
    LABELS.container.map((size) => <LiteralContainer key={size} className={object} size={size} />),
  cookie: (object: string) =>
    LABELS.cookie.map((variant) => (
      <LiteralCookie key={variant} className={object} variant={variant} />
    )),
  menu: (object: string) =>
    LABELS.menu.map((variant) => (
      <LiteralMenu key={variant} className={object} variant={variant} />
    )),
  spinner: (object: string) =>
    LABELS.spinner.map((speed) => <LiteralSpinner key={speed} className={object} speed={speed} />),
  switch: (object: string, setLabel: SetLabel) => [
    <LiteralSwitch
      key="on"
      aria-label="Light switch"
      className={object}
      defaultChecked
      onCheckedChange={(on) => {
        setLabel(0, on ? "on" : "off");
      }}
    />,
    <LiteralSwitch
      key="off"
      aria-label="Spare light switch"
      className={object}
      onCheckedChange={(on) => {
        setLabel(1, on ? "on" : "off");
      }}
    />,
    <LiteralSwitch
      key="disabled"
      aria-label="Taped-over light switch"
      className={object}
      disabled
    />,
  ],
  toast: (object: string) =>
    LABELS.toast.map((variant) => (
      <LiteralToast key={variant} className={object} variant={variant} />
    )),
} satisfies Record<Pun, (object: string, setLabel: SetLabel) => ReactNode[]>;

interface CardOwnProps {
  pun: Pun;
  size?: CardSize;
  restock?: number;
}

type LiteralCardProps = Omit<ComponentProps<"figure">, keyof CardOwnProps | "children"> &
  CardOwnProps;

const CardRow = ({ pun, size }: { pun: Pun; size: CardSize }) => {
  const [labels, setLabels] = useState<readonly string[]>(LABELS[pun]);
  const reduce = useReducedMotion() === true;

  const setLabel = (slot: number, label: string) => {
    setLabels((current) => current.map((item, i) => (i === slot ? label : item)));
  };

  const slots = SLOTS[pun](objectVariants({ size }), setLabel);

  return (
    <div className={rowVariants({ size })}>
      {slots.map((slot, i) => (
        <div
          key={LABELS[pun][i]}
          data-literal-slot={i}
          className={cn(
            "flex flex-col items-center",
            size === "sm" ? "gap-2" : "gap-[clamp(0.6rem,2cqw,1.5rem)]",
          )}
        >
          {slot}
          <span aria-hidden className={cn(labelVariants({ size }), "relative grid")}>
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={labels[i]}
                className="col-start-1 row-start-1"
                initial={reduce ? { opacity: 0 } : { filter: "blur(4px)", opacity: 0, y: 6 }}
                animate={reduce ? { opacity: 1 } : { filter: "blur(0px)", opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { filter: "blur(4px)", opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              >
                {labels[i]}
              </motion.span>
            </AnimatePresence>
          </span>
        </div>
      ))}
    </div>
  );
};

const CardBody = ({ className, pun, size = "md", restock = 0, ...props }: LiteralCardProps) => (
  <figure
    data-slot="literal-card"
    data-pun={pun}
    className={cn(cardVariants({ size }), className)}
    {...props}
  >
    <div className="grid">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={restock}
          data-restock={restock}
          className="col-start-1 row-start-1 flex justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14, ease: "easeOut" }}
        >
          <CardRow pun={pun} size={size} />
        </motion.div>
      </AnimatePresence>
    </div>
    <figcaption className={titleVariants({ size })}>
      <span aria-hidden className="text-[var(--literal-muted,#5f5f6a)]">
        {"<"}
      </span>
      {TITLES[pun]}
      <span aria-hidden className="text-[var(--literal-muted,#5f5f6a)]">
        {" />"}
      </span>
    </figcaption>
  </figure>
);

const LiteralCard = (props: LiteralCardProps) => <CardBody key={props.pun} {...props} />;

const themeVariants = cva("relative flex items-center justify-center overflow-hidden", {
  defaultVariants: { theme: "light" },
  variants: {
    theme: {
      dark: "bg-[#121214] [--literal-dim-edge:#2c2c30] [--literal-ghost:0.2] [--literal-steam:#71717a] [--literal-dim:#3a3a3f] [--literal-focus:#a1a1aa] [--literal-ink:#f4f4f5] [--literal-muted:#9a9aa5] [--literal-shadow-tight:rgb(0_0_0/0.45)] [--literal-shadow:rgb(0_0_0/0.6)]",
      light:
        "bg-[#fbfbf9] [--literal-focus:#71717a] [--literal-ink:#18181b] [--literal-muted:#5f5f6a]",
    },
  },
});

interface LiteralUiOwnProps {
  view?: "stage" | "grid";
  pun?: Pun;
  tour?: boolean;
  interval?: number;
  size?: CardSize;
  theme?: "light" | "dark";
}

type LiteralUiProps = Omit<ComponentProps<"div">, keyof LiteralUiOwnProps | "children"> &
  LiteralUiOwnProps;

const IDLE_AFTER_TOUCH = 6000;

interface TourState {
  index: number;
  visits: Record<Pun, number>;
}

type TourAction = { type: "advance" } | { type: "jump"; pun: Pun } | { type: "replay" };

const tourReducer = (state: TourState, action: TourAction) => {
  if (action.type === "jump") {
    return {
      index: PUNS.indexOf(action.pun),
      visits: { ...state.visits, [action.pun]: state.visits[action.pun] + 1 },
    };
  }

  if (action.type === "replay") {
    const here = PUNS[state.index] ?? "toast";

    return { ...state, visits: { ...state.visits, [here]: state.visits[here] + 1 } };
  }

  const index = (state.index + 1) % PUNS.length;
  const next = PUNS[index] ?? "toast";

  return { index, visits: { ...state.visits, [next]: state.visits[next] + 1 } };
};

const NO_VISITS = {
  button: 0,
  container: 0,
  cookie: 0,
  menu: 0,
  spinner: 0,
  switch: 0,
  toast: 0,
} satisfies Record<Pun, number>;

const LiteralUi = ({
  className,
  view = "stage",
  pun = "toast",
  tour = true,
  interval = 1.8,
  size = "md",
  theme = "light",
  ...props
}: LiteralUiProps) => {
  const [{ index, visits }, dispatch] = useReducer(tourReducer, {
    index: PUNS.indexOf(pun),
    visits: { ...NO_VISITS, [pun]: 1 },
  });

  const [shownPun, setShownPun] = useState(pun);
  const rootRef = useRef<HTMLDivElement>(null);
  const touchedAt = useRef(Number.NEGATIVE_INFINITY);
  const hovering = useRef(false);
  const reduce = useReducedMotion() === true;

  if (pun !== shownPun) {
    setShownPun(pun);
    dispatch({ pun, type: "jump" });
  }

  const current = PUNS[index] ?? "toast";
  const lap = (item: Pun) => Math.max(visits[item] - 1, 0);

  useEffect(() => {
    const root = rootRef.current;

    const touch = (event: Event) => {
      if (event.isTrusted) {
        touchedAt.current = performance.now();
      }
    };

    const enter = (event: PointerEvent) => {
      hovering.current =
        event.isTrusted &&
        event.pointerType === "mouse" &&
        event.target instanceof Element &&
        event.target.closest("[data-literal-slot]") !== null;
    };

    const leave = () => {
      hovering.current = false;
    };

    root?.addEventListener("pointerdown", touch);
    root?.addEventListener("keydown", touch);
    root?.addEventListener("pointermove", enter);
    root?.addEventListener("pointerleave", leave);

    return () => {
      root?.removeEventListener("pointerdown", touch);
      root?.removeEventListener("keydown", touch);
      root?.removeEventListener("pointermove", enter);
      root?.removeEventListener("pointerleave", leave);
    };
  }, []);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const ms = interval * (reduce ? 2000 : 1000);
    const fresh = Math.max(visits[current] - 1, 0);

    const idle = () =>
      !hovering.current &&
      performance.now() - touchedAt.current > IDLE_AFTER_TOUCH &&
      rootRef.current?.querySelector(":focus-visible") === null;

    let missed = false;

    const beat = (at: number, slot: number) =>
      setTimeout(
        () => {
          if (!idle()) {
            missed = true;

            return;
          }

          const target = rootRef.current?.querySelector(
            `[data-pun="${current}"] [data-restock="${fresh}"] [data-literal-slot="${slot}"]`,
          )?.firstElementChild;

          if (target instanceof HTMLElement) {
            target.click();
          }
        },
        (at * ms) / BEAT_BASE,
      );

    const advance = () => {
      if (idle()) {
        dispatch({ type: missed ? "replay" : "advance" });
      } else {
        timers.push(setTimeout(advance, 1000));
      }
    };

    if (tour) {
      for (const [at, slot] of BEATS[current]) {
        timers.push(beat(at, slot));
      }

      timers.push(setTimeout(advance, ms));
    }

    return () => {
      for (const timer of timers) {
        clearTimeout(timer);
      }
    };
  }, [tour, interval, current, visits, reduce]);

  return (
    <div
      data-slot="literal-ui"
      className={cn(themeVariants({ theme }), className)}
      {...props}
      ref={mergeRefs(rootRef, props.ref)}
    >
      {view === "stage" ? (
        <div className="grid w-full">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current}
              className="col-start-1 row-start-1 flex w-full items-center justify-center px-4"
              initial={reduce ? { opacity: 0 } : { filter: "blur(6px)", opacity: 0, y: 8 }}
              animate={reduce ? { opacity: 1 } : { filter: "blur(0px)", opacity: 1, y: 0 }}
              exit={
                reduce
                  ? { opacity: 0, transition: { duration: 0.12 } }
                  : {
                      filter: "blur(4px)",
                      opacity: 0,
                      transition: { duration: 0.12, ease: "easeIn" },
                      y: -6,
                    }
              }
              transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
            >
              <LiteralCard pun={current} size={size} restock={lap(current)} />
            </motion.div>
          </AnimatePresence>
        </div>
      ) : (
        <div className="@container w-full max-w-[1180px] p-3 sm:p-6">
          <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @5xl:grid-cols-4">
            {PUNS.map((item) => (
              <LiteralCard
                key={item}
                pun={item}
                restock={lap(item)}
                size="sm"
                data-active={tour && item === current ? "" : undefined}
                className="rounded-3xl bg-[var(--literal-ink)]/[0.025] px-4 py-8 ring-1 last:@xl:col-span-2 ring-[var(--literal-ink)]/5 transition-[box-shadow,background-color] duration-300 data-active:bg-[var(--literal-ink)]/[0.06] data-active:ring-[var(--literal-ink)]/25"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export { LiteralCard, LiteralUi, PUNS };

export type { LiteralCardProps, LiteralUiProps, Pun };
