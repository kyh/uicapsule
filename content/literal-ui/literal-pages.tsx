"use client";

import { Button } from "@base-ui/react/button";
import { Progress } from "@base-ui/react/progress";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { cn } from "cn";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { createContext, use, useEffect, useReducer, useRef, useState } from "react";

import { LiteralButton, LiteralPushButton } from "./literal-button";
import { LiteralContainer } from "./literal-container";
import type { ContainerSize } from "./literal-container";
import { LiteralCookie } from "./literal-cookie";
import type { CookieVariant } from "./literal-cookie";
import { MONO, blob } from "./literal-core";
import { LiteralMenu } from "./literal-menu";
import type { LiteralMenuItem } from "./literal-menu";
import { LiteralSpinner } from "./literal-spinner";
import type { SpinnerSpeed } from "./literal-spinner";
import { LiteralSwitch } from "./literal-switch";
import { LiteralToast } from "./literal-toast";
import type { ToastVariant } from "./literal-toast";
import { useLiteralToast } from "./literal-toaster";
import type { LiteralToastOptions } from "./literal-toaster";

const PUNS = ["toast", "switch", "menu", "button", "cookie", "spinner", "container"] as const;

type Pun = (typeof PUNS)[number];

const isPun = (value: unknown): value is Pun => PUNS.some((pun) => pun === value);

const TITLES = {
  button: "Button",
  container: "Container",
  cookie: "Cookie",
  menu: "Menu",
  spinner: "Spinner",
  switch: "Switch",
  toast: "Toast",
} satisfies Record<Pun, string>;

const DOCS = {
  button: {
    base: "Toggle · Button",
    lede: "Sewn on, not styled on. Click to stitch it down, click again and it comes loose.",
  },
  container: {
    base: "Toggle Group",
    lede: "Layout widths, shipped in three sizes. Pick one and the page fits it.",
  },
  cookie: {
    base: "Button",
    lede: "A consent banner with honest portions: the whole cookie, the necessary bite, or crumbs.",
  },
  menu: {
    base: "Drawer · Menu",
    lede: "The hamburger slides out a sidebar drawer. Kebab and meatballs hand you the menu.",
  },
  spinner: {
    base: "Button · Progress",
    lede: "Spins while work runs and coasts to a stop when it's done. Progress comes by the chocolate bar.",
  },
  switch: {
    base: "Switch",
    lede: "A real light switch. Flip it and the page goes dark. The taped one stays put.",
  },
  toast: {
    base: "Toast",
    lede: "Notifications that pop up from the bottom when something's done. Plain, buttered or burnt.",
  },
} satisfies Record<Pun, { base: string; lede: string }>;

const API = {
  button: [
    ["variant", `"primary" | "secondary" | "ghost"`, `"primary"`, "Thread colour and face."],
    ["pressed", "boolean", "–", "Stitched down when true."],
    ["onPressedChange", "(pressed: boolean) => void", "–", "Fires on each stitch and unpick."],
    ["children", "ReactNode", "–", "Label sewn under the button."],
    ["LiteralPushButton", "Button props", "–", "One-shot press for actions like Cancel."],
  ],
  container: [
    ["size", `"sm" | "md" | "lg"`, `"md"`, "Which box ships."],
    [
      "onClick",
      "(event: MouseEvent) => void",
      "–",
      "Drops the box. Compose with Toggle to select.",
    ],
  ],
  cookie: [
    ["variant", `"all" | "necessary" | "none"`, `"all"`, "Whole cookie, biscuit, or crumbs."],
    ["bites", "0 | 1 | 2 | 3", "–", "Bites taken, controlled."],
    ["onBitesChange", "(bites: number) => void", "–", "Fires after each bite."],
  ],
  menu: [
    [
      "variant",
      `"hamburger" | "kebab" | "meatballs"`,
      `"hamburger"`,
      "Hamburger opens a sidebar, the rest a popover.",
    ],
    ["items", "LiteralMenuItem[]", "–", "label, current, tone and onSelect."],
    ["title", "string", `"Menu"`, "Sidebar heading and trigger name."],
    ["open", "boolean", "–", "Controlled open state."],
    ["onOpenChange", "(open: boolean) => void", "–", "Fires when it opens or closes."],
  ],
  spinner: [
    ["speed", `"slow" | "normal" | "fast"`, `"normal"`, "Idle spin rate."],
    ["spinning", "boolean", "true", "Coasts to a stop when false."],
    ["onClick", "(event: MouseEvent) => void", "–", "Every click flicks it faster."],
  ],
  switch: [
    ["checked", "boolean", "–", "Controlled on state."],
    ["disabled", "boolean", "false", "Tapes the switch over."],
    ["onCheckedChange", "(checked: boolean) => void", "–", "Fires when flipped."],
  ],
  toast: [
    ["variant", `"default" | "success" | "error"`, `"default"`, "Plain, buttered or burnt."],
    ["title", "string", "–", "Passed to toast()."],
    ["description", "string", "–", "Passed to toast()."],
  ],
} satisfies Record<Pun, readonly (readonly [string, string, string, string])[]>;

const USAGE = {
  button: `<LiteralButton
  variant="primary"
  pressed={live}
  onPressedChange={setLive}
>
  Publish
</LiteralButton>`,
  container: `<ToggleGroup value={[size]}>
  <Toggle
    value="md"
    render={<LiteralContainer size="md" />}
  />
</ToggleGroup>`,
  cookie: `<LiteralCookie
  variant="necessary"
  onClick={acceptNecessary}
/>`,
  menu: `<LiteralMenu
  variant="kebab"
  items={[
    { label: "Edit", onSelect: edit },
    { label: "Refund", tone: "danger" },
  ]}
/>`,
  spinner: `<LiteralSpinner
  speed="fast"
  spinning={!done}
/>`,
  switch: `<LiteralSwitch
  checked={lights}
  onCheckedChange={setLights}
/>`,
  toast: `const toast = useLiteralToast();

toast({
  title: "Changes saved",
  variant: "success",
});`,
} satisfies Record<Pun, string>;

const PortalContext = createContext<HTMLElement | null>(null);

const CARD =
  "rounded-2xl border border-[var(--literal-line)] bg-[var(--literal-surface)] shadow-[0_1px_2px_rgb(0_0_0/0.04),0_4px_16px_rgb(0_0_0/0.04)]";

const CAPTION = cn(MONO, "text-xs text-[var(--literal-muted)]");

const TEXT_BUTTON =
  "rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--literal-ink)] outline-hidden transition-colors hover:bg-[var(--literal-ink)]/[0.07] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-[var(--literal-focus)]";

const useTimers = () => {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(
    () => () => {
      for (const timer of timers.current) {
        clearTimeout(timer);
      }
    },
    [],
  );

  return (run: () => void, ms: number) => {
    timers.current.push(setTimeout(run, ms));
  };
};

const TOASTS = {
  default: {
    call: "toast()",
    description: "Plain, as ordered.",
    title: "Your toast is ready",
  },
  error: {
    call: `toast({ variant: "error" })`,
    description: "Burnt to a crisp. Try again.",
    title: "Upload failed",
  },
  success: {
    call: `toast({ variant: "success" })`,
    description: "Buttered and synced.",
    title: "Changes saved",
  },
} satisfies Record<ToastVariant, { call: string; description: string; title: string }>;

const TOAST_VARIANTS = ["default", "success", "error"] as const;

const ToastExample = () => {
  const toast = useLiteralToast();

  return (
    <div className="flex flex-wrap items-end justify-center gap-x-[clamp(1.25rem,6cqw,3.5rem)] gap-y-6">
      {TOAST_VARIANTS.map((variant) => (
        <div key={variant} className="flex flex-col items-center gap-3">
          <LiteralToast
            data-tour={`toast-${variant}`}
            variant={variant}
            aria-label={`Send a ${variant} toast`}
            className="size-[clamp(6.5rem,17cqw,8rem)]"
            onClick={() => {
              const { description, title } = TOASTS[variant];

              toast({ description, title, variant });
            }}
          />
          <code className={CAPTION}>{TOASTS[variant].call}</code>
        </div>
      ))}
    </div>
  );
};

type Status = "editing" | "draft" | "published";

const STATUS = {
  draft: "Draft",
  editing: "Unsaved",
  published: "Live",
} satisfies Record<Status, string>;

const SEWN = {
  draft: { description: "Stitched into your drafts.", title: "Draft saved" },
  editing: { description: "The button came loose. Back to editing.", title: "Unpublished" },
  published: {
    description: "Sewn on tight. 3 changes are live.",
    title: "Published",
    variant: "success",
  },
} satisfies Record<Status, LiteralToastOptions>;

const ButtonExample = () => {
  const toast = useLiteralToast();
  const [status, setStatus] = useState<Status>("editing");

  const sew = (next: Status) => {
    setStatus(next);
    toast(SEWN[next]);
  };

  return (
    <div className={cn(CARD, "w-full max-w-[27rem] p-5 @md:p-6")}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold">Publish 3 changes?</p>
        <span
          data-status={status}
          data-slot="literal-status-label"
          className="relative shrink-0 rotate-2 rounded-[2px] bg-[#F3ECDD] bg-[repeating-linear-gradient(0deg,rgb(0_0_0/0.035)_0_1px,transparent_1px_3px)] px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#5B4636] uppercase shadow-[0_1px_2px_rgb(0_0_0/0.18)] outline-[1.5px] outline-offset-[-4px] outline-[#5B4636]/45 outline-dashed transition-colors duration-300 data-[status=draft]:bg-[#E9E4F7] data-[status=draft]:text-[#4A3C86] data-[status=draft]:outline-[#4A3C86]/45 data-[status=published]:bg-[#3159F6] data-[status=published]:text-white data-[status=published]:outline-white/60"
        >
          {STATUS[status]}
        </span>
      </div>
      <p className="mt-1 text-sm text-[var(--literal-muted)]">
        Everyone with the link sees the new coat right away.
      </p>
      <div className="mt-5 mb-7 flex items-start justify-end gap-[clamp(1rem,5cqw,2rem)]">
        <LiteralPushButton
          data-tour="button-ghost"
          variant="ghost"
          className="size-[clamp(3.5rem,13cqw,4.5rem)]"
          onClick={() => {
            const was = status;

            setStatus("editing");
            toast(
              was === "published"
                ? { description: "Unpublished. Back to editing.", title: "Changes pulled" }
                : { description: "Nothing went out.", title: "Changes discarded" },
            );
          }}
        >
          Cancel
        </LiteralPushButton>
        <LiteralButton
          data-tour="button-secondary"
          variant="secondary"
          className="size-[clamp(3.5rem,13cqw,4.5rem)]"
          pressed={status === "draft"}
          onPressedChange={(pressed) => {
            sew(pressed ? "draft" : "editing");
          }}
        >
          Save draft
        </LiteralButton>
        <LiteralButton
          data-tour="button-primary"
          variant="primary"
          className="size-[clamp(3.5rem,13cqw,4.5rem)]"
          pressed={status === "published"}
          onPressedChange={(pressed) => {
            sew(pressed ? "published" : "editing");
          }}
        >
          Publish
        </LiteralButton>
      </div>
    </div>
  );
};

const ORDERS = [
  { dish: "Double cheeseburger", id: "#2041", price: "$14" },
  { dish: "Lamb kebab plate", id: "#2042", price: "$12" },
  { dish: "Spaghetti and meatballs", id: "#2043", price: "$16" },
  { dish: "Tiramisu", id: "#2044", price: "$9" },
] as const;

const SECTIONS = [
  ["Starters", "6 dishes on the pass."],
  ["Mains", "12 dishes on the pass."],
  ["Desserts", "4 dishes on the pass."],
  ["Drinks", "The bar is open."],
] as const;

const MenuExample = () => {
  const toast = useLiteralToast();
  const container = use(PortalContext);
  const [section, setSection] = useState<string>("Mains");
  const [card, setCard] = useState<HTMLDivElement | null>(null);

  const pick = (label: string, description: string, tone?: "danger") =>
    ({
      label,
      onSelect: () => {
        toast({ description, title: label, variant: tone === "danger" ? "error" : "default" });
      },
      tone,
    }) satisfies LiteralMenuItem;

  return (
    <div className={cn(CARD, "w-full max-w-[30rem] overflow-hidden")}>
      <div className="flex items-center gap-2 border-b border-[var(--literal-line)] py-1.5 pr-2 pl-1.5">
        <LiteralMenu
          data-tour="menu-hamburger"
          variant="hamburger"
          title="Kitchen"
          container={card}
          contained
          className="size-14"
          items={SECTIONS.map(([label, description]) => ({
            current: label === section,
            label,
            onSelect: () => {
              setSection(label);
              toast({ description, title: label });
            },
          }))}
        />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{section}</p>
          <p className="text-xs text-[var(--literal-muted)]">Tonight, 4 open orders</p>
        </div>
        <LiteralMenu
          data-tour="menu-meatballs"
          variant="meatballs"
          title="Service"
          container={container}
          className="mr-1 ml-auto size-16"
          items={[
            pick("Print tickets", "3 tickets sent to the pass."),
            pick("Pause orders", "New orders wait 15 minutes."),
            pick("Close kitchen", "No new orders tonight.", "danger"),
          ]}
        />
      </div>
      <div ref={setCard} className="relative">
        <ul>
          {ORDERS.map((order, i) => (
            <li
              key={order.id}
              className="flex items-center gap-3 border-b border-[var(--literal-line)] py-1 pr-2 pl-4 last:border-b-0"
            >
              <span className={cn(MONO, "w-12 shrink-0 text-xs text-[var(--literal-muted)]")}>
                {order.id}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm">{order.dish}</span>
              <span className="text-sm text-[var(--literal-muted)] tabular-nums">
                {order.price}
              </span>
              <LiteralMenu
                data-tour={i === 0 ? "menu-kebab" : undefined}
                variant="kebab"
                title={`Order ${order.id}`}
                container={container}
                className="size-12"
                items={[
                  pick("Edit order", `${order.id} is open for changes.`),
                  pick("Duplicate", `${order.id} is back on the grill.`),
                  pick("Refund", `${order.price} back to the card.`, "danger"),
                ]}
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

const CONSENT = {
  all: {
    label: "Accept all",
    toast: {
      description: "The whole cookie. Enjoy.",
      title: "All cookies accepted",
      variant: "success",
    },
  },
  necessary: {
    label: "Necessary",
    toast: { description: "Just the bite we need.", title: "Necessary cookies only" },
  },
  none: {
    label: "Reject all",
    toast: { description: "Only crumbs left.", title: "Cookies rejected", variant: "error" },
  },
} satisfies Record<CookieVariant, { label: string; toast: LiteralToastOptions }>;

const COOKIE_VARIANTS = ["all", "necessary", "none"] as const;

const CookieExample = () => {
  const toast = useLiteralToast();
  const later = useTimers();
  const reduce = useReducedMotion() === true;
  const [open, setOpen] = useState(true);
  const [choice, setChoice] = useState<CookieVariant | null>(null);
  const settings = useRef<HTMLButtonElement>(null);
  const deciding = useRef(false);
  const hadFocus = useRef(false);

  return (
    <div
      className={cn(
        CARD,
        "@container relative h-[clamp(17rem,50cqw,19rem)] w-full max-w-[34rem] overflow-hidden",
      )}
    >
      <div aria-hidden className="flex flex-col gap-3 p-5">
        <div className="flex items-center gap-2">
          <span className="size-5 rounded-md bg-[var(--literal-ink)]/10" />
          <span className="h-2.5 w-20 rounded-full bg-[var(--literal-ink)]/10" />
          <span className="ml-auto h-2.5 w-12 rounded-full bg-[var(--literal-ink)]/[0.07]" />
        </div>
        <span className="mt-2 h-4 w-3/5 rounded-full bg-[var(--literal-ink)]/10" />
        <span className="h-2.5 w-full rounded-full bg-[var(--literal-ink)]/[0.06]" />
        <span className="h-2.5 w-11/12 rounded-full bg-[var(--literal-ink)]/[0.06]" />
        <span className="h-2.5 w-4/5 rounded-full bg-[var(--literal-ink)]/[0.06]" />
      </div>
      <div className="absolute bottom-3 left-5 flex items-center gap-2">
        <Button
          ref={settings}
          data-tour="cookie-manage"
          disabled={open}
          className={cn(
            TEXT_BUTTON,
            "-ml-2.5 text-xs text-[var(--literal-muted)] data-disabled:opacity-0",
          )}
          onClick={() => {
            setOpen(true);
          }}
        >
          Cookie settings
        </Button>
        {choice !== null && !open && (
          <span className={CAPTION}>{CONSENT[choice].label.toLowerCase()}</span>
        )}
      </div>
      <AnimatePresence
        initial={false}
        onExitComplete={() => {
          if (hadFocus.current) {
            settings.current?.focus();
          }
        }}
      >
        {open && (
          <motion.section
            aria-label="Cookie consent"
            data-slot="literal-cookie-banner"
            className="absolute inset-x-1.5 bottom-3 drop-shadow-[0_10px_16px_rgb(0_0_0/0.22)]"
            initial={reduce ? { opacity: 0 } : { rotate: -3, y: "125%" }}
            animate={reduce ? { opacity: 1 } : { rotate: 0, y: 0 }}
            exit={reduce ? { opacity: 0 } : { rotate: 3, y: "125%" }}
            transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
          >
            <div
              aria-hidden
              className="absolute inset-x-0 top-2 bottom-2 bg-[#A8322A] [clip-path:polygon(0_0,100%_0,calc(100%-18px)_50%,100%_100%,0_100%,18px_50%)]"
            />
            <div className="relative mx-3 flex flex-col gap-3 bg-[#FFF3DC] px-3 py-3.5 @sm:mx-5 @sm:px-5 text-[#3B2416] shadow-[inset_0_5px_0_#D2483A,inset_0_-5px_0_#D2483A] @md:flex-row @md:items-center @md:gap-4">
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-1.5 top-2 bottom-2 border-y border-dashed border-[#D2483A]/50"
              />
              <div className="min-w-0 flex-1 text-center @md:text-left">
                <p className="font-[family-name:'Iowan_Old_Style','Palatino_Linotype',Palatino,Georgia,serif] text-base font-bold tracking-wide">
                  We baked some cookies
                </p>
                <p className="mt-0.5 text-xs text-[#3B2416]/70">
                  Pick a portion. You can change it later.
                </p>
              </div>
              <div className="flex items-start justify-center gap-[clamp(0.75rem,3cqw,1.25rem)]">
                {COOKIE_VARIANTS.map((variant) => (
                  <div key={variant} className="flex flex-col items-center gap-1">
                    <LiteralCookie
                      data-tour={`cookie-${variant}`}
                      variant={variant}
                      aria-label={CONSENT[variant].label}
                      className="size-14 @sm:size-16"
                      onClick={(event) => {
                        if (deciding.current) {
                          event.preventDefault();

                          return;
                        }

                        const cookie = event.currentTarget;

                        deciding.current = true;
                        setChoice(variant);
                        later(() => {
                          hadFocus.current = cookie.contains(document.activeElement);
                          deciding.current = false;
                          setOpen(false);
                          toast(CONSENT[variant].toast);
                        }, 520);
                      }}
                    />
                    <span aria-hidden className="text-xs font-medium whitespace-nowrap">
                      {CONSENT[variant].label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
};

interface SwitchExampleProps {
  lights: boolean;
  onLightsChange: (on: boolean) => void;
}

const SwitchRow = ({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children: ReactNode;
}) => (
  <div className="flex items-center gap-4 border-b border-[var(--literal-line)] py-2 pr-2 pl-5 last:border-b-0">
    <div className="min-w-0 flex-1">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-0.5 text-xs text-[var(--literal-muted)]">{detail}</p>
    </div>
    {children}
  </div>
);

const SwitchExample = ({ lights, onLightsChange }: SwitchExampleProps) => {
  const toast = useLiteralToast();

  return (
    <div className={cn(CARD, "w-full max-w-[27rem]")}>
      <p className="border-b border-[var(--literal-line)] px-5 py-3 text-sm font-semibold">
        Settings
      </p>
      <SwitchRow title="Lights" detail="Turns this whole page on and off.">
        <LiteralSwitch
          data-tour="switch-lights"
          aria-label="Lights"
          className="size-16"
          checked={lights}
          onCheckedChange={(on) => {
            onLightsChange(on);
            toast(
              on
                ? { description: "Light mode, the literal way.", title: "Lights on" }
                : { description: "Dark mode, the literal way.", title: "Lights off" },
            );
          }}
        />
      </SwitchRow>
      <SwitchRow title="Porch light" detail="Leave it on for late deliveries.">
        <LiteralSwitch
          data-tour="switch-porch"
          aria-label="Porch light"
          className="size-16"
          onCheckedChange={(on) => {
            toast({
              description: on ? "Couriers can find the door." : "Saving a little power.",
              title: on ? "Porch light on" : "Porch light off",
            });
          }}
        />
      </SwitchRow>
      <SwitchRow title="Breaker 4" detail="Taped over by facilities. Ask first.">
        <LiteralSwitch aria-label="Breaker 4" className="size-16" disabled />
      </SwitchRow>
    </div>
  );
};

const JOBS = [
  { name: "api", rate: 22, speed: "fast" },
  { name: "web", rate: 13, speed: "normal" },
  { name: "docs", rate: 7, speed: "slow" },
] as const satisfies readonly { name: string; rate: number; speed: SpinnerSpeed }[];

type JobName = (typeof JOBS)[number]["name"];

type Deploys = Record<JobName, number>;

type DeployAction =
  | { type: "tick"; dt: number }
  | { type: "nudge"; name: JobName }
  | { type: "reset" };

const START: Deploys = { api: 0, docs: 0, web: 0 };

const NUDGE = 14;

const deployReducer = (state: Deploys, action: DeployAction) => {
  if (action.type === "reset") {
    return START;
  }

  if (action.type === "nudge") {
    return { ...state, [action.name]: Math.min(state[action.name] + NUDGE, 100) };
  }

  const next: Deploys = { ...state };

  for (const job of JOBS) {
    next[job.name] = Math.min(state[job.name] + job.rate * action.dt, 100);
  }

  return next;
};

const SpinnerExample = () => {
  const toast = useLiteralToast();
  const [deploys, dispatch] = useReducer(deployReducer, START);
  const announced = useRef(new Set<JobName>());
  const running = JOBS.some((job) => deploys[job.name] < 100);

  useEffect(() => {
    let last = performance.now();

    const timer = setInterval(() => {
      const now = performance.now();

      if (running) {
        dispatch({ dt: (now - last) / 1000, type: "tick" });
      }

      last = now;
    }, 100);

    return () => {
      clearInterval(timer);
    };
  }, [running]);

  useEffect(() => {
    for (const job of JOBS) {
      if (deploys[job.name] >= 100 && !announced.current.has(job.name)) {
        announced.current.add(job.name);
        toast({
          description: `${job.name}.literal.dev is serving.`,
          title: `${job.name} is live`,
          variant: "success",
        });
      }
    }
  }, [deploys, toast]);

  return (
    <div className={cn(CARD, "w-full max-w-[28rem]")}>
      <div className="flex items-center justify-between border-b border-[var(--literal-line)] py-2 pr-2 pl-5">
        <p className="text-sm font-semibold">Deploys</p>
        <Button
          disabled={running}
          className={cn(TEXT_BUTTON, "data-disabled:pointer-events-none data-disabled:opacity-40")}
          onClick={() => {
            announced.current.clear();
            dispatch({ type: "reset" });
          }}
        >
          Redeploy
        </Button>
      </div>
      <ul>
        {JOBS.map((job) => {
          const value = Math.round(deploys[job.name]);
          const done = value >= 100;

          return (
            <li
              key={job.name}
              className="flex items-center gap-3 border-b border-[var(--literal-line)] py-1.5 pr-5 pl-2 last:border-b-0"
            >
              <LiteralSpinner
                data-tour={`spinner-${job.name}`}
                speed={job.speed}
                spinning={!done}
                disabled={done}
                aria-label={done ? `${job.name} deployed` : `Hurry ${job.name} along`}
                className="size-14"
                onClick={() => {
                  if (!done) {
                    dispatch({ name: job.name, type: "nudge" });
                  }
                }}
              />
              <Progress.Root value={value} className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <Progress.Label className={cn(MONO, "text-sm")}>{job.name}</Progress.Label>
                  <span className="text-xs text-[var(--literal-muted)] tabular-nums">
                    {done ? "Live" : `Building ${value}%`}
                  </span>
                </div>
                <Progress.Track
                  data-slot="literal-chocolate-bar"
                  className="relative h-3.5 overflow-hidden rounded-[3px] bg-[var(--literal-ink)]/[0.07] shadow-[inset_0_1px_2px_rgb(0_0_0/0.12)] after:pointer-events-none after:absolute after:inset-0 after:bg-[repeating-linear-gradient(90deg,transparent_0_calc(12.5%-2px),rgb(0_0_0/0.22)_calc(12.5%-2px)_calc(12.5%-1px),rgb(255_255_255/0.14)_calc(12.5%-1px)_12.5%)] after:content-['']"
                >
                  <Progress.Indicator
                    className={cn(
                      "block h-full bg-[linear-gradient(180deg,#9A6240,#6B3B22_55%,#552C18)] shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] transition-[width] duration-150 ease-linear",
                      done && "bg-[linear-gradient(180deg,#A86C47,#7A4529_55%,#5E331D)]",
                    )}
                  />
                </Progress.Track>
              </Progress.Root>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

const WIDTHS = {
  lg: { label: "1024px", width: "100%" },
  md: { label: "768px", width: "75%" },
  sm: { label: "640px", width: "62.5%" },
} satisfies Record<ContainerSize, { label: string; width: string }>;

const CONTAINER_SIZES = ["sm", "md", "lg"] as const;

const isSize = (value: unknown): value is ContainerSize =>
  CONTAINER_SIZES.some((size) => size === value);

const ContainerExample = () => {
  const [size, setSize] = useState<ContainerSize>("md");

  return (
    <div className="flex w-full max-w-[32rem] flex-col items-center gap-6">
      <ToggleGroup
        aria-label="Container size"
        value={[size]}
        onValueChange={(value) => {
          const [next] = value;

          if (isSize(next)) {
            setSize(next);
          }
        }}
        className="flex items-start gap-[clamp(0.75rem,5cqw,2rem)]"
      >
        {CONTAINER_SIZES.map((item) => (
          <div
            key={item}
            data-selected={item === size ? "" : undefined}
            className="flex flex-col items-center gap-1 rounded-2xl px-1.5 pt-1 pb-2 transition-colors duration-300 data-[selected]:bg-[var(--literal-ink)]/[0.07] data-[selected]:ring-1 data-[selected]:ring-[var(--literal-ink)]/15"
          >
            <Toggle
              data-tour={`container-${item}`}
              value={item}
              aria-label={`${item} container, ${WIDTHS[item].label}`}
              render={
                <LiteralContainer
                  size={item}
                  className="size-[clamp(6rem,20cqw,8rem)] transition-[opacity,translate] duration-300 not-data-pressed:opacity-70 hover:not-data-pressed:opacity-100"
                />
              }
            />
            <span
              aria-hidden
              className={cn(
                MONO,
                "text-xs transition-colors",
                item === size
                  ? "font-semibold text-[var(--literal-ink)]"
                  : "text-[var(--literal-muted)]",
              )}
            >
              {item}
            </span>
          </div>
        ))}
      </ToggleGroup>
      <div className="w-full rounded-xl border border-dashed border-[var(--literal-ink)]/20 p-2">
        <div
          className={cn(
            CARD,
            "mx-auto flex flex-col gap-2 p-4 transition-[width] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          )}
          style={{ width: WIDTHS[size].width }}
        >
          <span className={CAPTION}>max-width: {WIDTHS[size].label}</span>
          <span className="h-2.5 w-full rounded-full bg-[var(--literal-ink)]/[0.07]" />
          <span className="h-2.5 w-4/5 rounded-full bg-[var(--literal-ink)]/[0.07]" />
        </div>
      </div>
    </div>
  );
};

interface PunPageProps extends SwitchExampleProps {
  pun: Pun;
}

const Example = ({ pun, lights, onLightsChange }: PunPageProps) => {
  if (pun === "toast") {
    return <ToastExample />;
  }

  if (pun === "button") {
    return <ButtonExample />;
  }

  if (pun === "menu") {
    return <MenuExample />;
  }

  if (pun === "cookie") {
    return <CookieExample />;
  }

  if (pun === "switch") {
    return <SwitchExample lights={lights} onLightsChange={onLightsChange} />;
  }

  if (pun === "spinner") {
    return <SpinnerExample />;
  }

  return <ContainerExample />;
};

const CRUMBS = [
  { d: blob(4.5, 7, [2.6, 2, 2.8, 2.2, 2.4], 0.3), fill: "#DCAB68" },
  { d: blob(11.5, 4.5, [1.8, 1.4, 1.9, 1.5], 0.9), fill: "#EDC88C" },
  { d: blob(17.5, 7.5, [1.3, 1.1, 1.4, 1.2], 0.2), fill: "#C99858" },
] as const;

const Crumbs = () => (
  <svg viewBox="0 0 22 11" className="block h-[13px] w-[26px]">
    {CRUMBS.map((crumb) => (
      <path key={crumb.d} d={crumb.d} fill={crumb.fill} />
    ))}
  </svg>
);

const NameTag = ({ children }: { children: string }) => (
  <span
    data-slot="literal-name-tag"
    className="ml-auto inline-flex max-w-full -rotate-2 flex-col overflow-hidden rounded-md bg-white text-center shadow-[0_1px_3px_rgb(0_0_0/0.16)] ring-1 ring-black/5"
  >
    <span className="bg-[#D93A2B] px-3 pt-0.5 text-[9px] leading-tight font-bold tracking-[0.18em] text-white uppercase">
      Hello
      <span className="block text-[7px] font-medium tracking-[0.08em] normal-case">
        I’m built on
      </span>
    </span>
    <span className="px-3 py-1 font-[family-name:'Marker_Felt','Segoe_Print','Bradley_Hand','Comic_Sans_MS',cursive] text-[13px] leading-tight text-balance text-[#1d1d1f]">
      {children}
    </span>
  </span>
);

const PunPage = (props: PunPageProps) => {
  const { pun } = props;
  const reduce = useReducedMotion() === true;

  return (
    <motion.article
      data-pun={pun}
      className="flex flex-col gap-6"
      initial={reduce ? { opacity: 0 } : { filter: "blur(4px)", opacity: 0, y: 6 }}
      animate={reduce ? { opacity: 1 } : { filter: "blur(0px)", opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
    >
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-xs text-[var(--literal-muted)]">
          <nav aria-label="Breadcrumb" data-slot="literal-breadcrumb">
            <ol className="flex items-center gap-1.5">
              <li>Components</li>
              <li aria-hidden>
                <Crumbs />
              </li>
              <li aria-current="page" className="text-[var(--literal-ink)]">
                {TITLES[pun]}
              </li>
            </ol>
          </nav>
          <NameTag>{`Base UI ${DOCS[pun].base}`}</NameTag>
        </div>
        <h1 className="w-fit -rotate-2 font-serif text-[clamp(3rem,7cqw,5rem)] leading-none font-black tracking-[-.06em] italic underline decoration-[#ff7954] decoration-wavy decoration-3 underline-offset-4">
          {TITLES[pun]}
        </h1>
        <p className="mt-4 max-w-[54ch] text-[16px] leading-relaxed text-[var(--literal-muted)]">
          {DOCS[pun].lede}
        </p>
      </header>
      <section
        aria-label="Example"
        className="relative flex min-h-[18rem] items-center justify-center rounded-sm border border-[var(--literal-line)] bg-[var(--literal-surface)] bg-[linear-gradient(#5b91bf22_1px,transparent_1px),linear-gradient(90deg,#5b91bf22_1px,transparent_1px)] [background-size:20px_20px] px-4 py-8 shadow-[1px_3px_5px_#44291124] before:absolute before:-top-2 before:-left-3 before:h-7 before:w-20 before:-rotate-12 before:bg-[#e6cb7a99] after:pointer-events-none after:absolute after:-right-3 after:-bottom-2 after:h-7 after:w-20 after:-rotate-12 after:bg-[#e6cb7a99] @md:px-8"
      >
        <div className="@container flex w-full items-center justify-center">
          <Example {...props} />
        </div>
      </section>
      <section aria-label="Usage" className="flex flex-col gap-2">
        <h2 className="w-fit -rotate-1 bg-[#ffc648] px-2 font-serif text-xl font-black text-[#37281a] italic">
          Recipe
        </h2>
        <pre
          className={cn(
            MONO,
            "border-y-2 border-dashed border-[var(--literal-line)] px-4 py-3 text-[13px] leading-relaxed break-words whitespace-pre-wrap",
          )}
        >
          <code>{USAGE[pun]}</code>
        </pre>
      </section>
      <section aria-label="API reference" className="@container flex flex-col gap-2">
        <h2 className="w-fit rotate-1 bg-[#a5dcba] px-2 font-serif text-xl font-black text-[#37281a] italic">
          Ingredients
        </h2>
        <dl className="overflow-hidden rounded-xl border border-[var(--literal-line)] text-[13px]">
          {API[pun].map(([prop, type, fallback, detail]) => (
            <div
              key={prop}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 border-b border-[var(--literal-line)] px-4 py-2.5 last:border-b-0 @lg:grid-cols-[10rem_minmax(0,1fr)_7rem]"
            >
              <dt className={cn(MONO, "font-medium break-words")}>{prop}</dt>
              <dd
                className={cn(
                  MONO,
                  "text-right text-[var(--literal-muted)] @lg:order-last @lg:text-left",
                )}
              >
                {fallback}
              </dd>
              <dd className="col-span-2 flex flex-col gap-0.5 @lg:col-span-1">
                <span className={cn(MONO, "break-words text-[var(--literal-muted)]")}>{type}</span>
                <span className="text-xs text-[var(--literal-muted)]">{detail}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </motion.article>
  );
};

export { PortalContext, PUNS, PunPage, TITLES, isPun };

export type { Pun };
