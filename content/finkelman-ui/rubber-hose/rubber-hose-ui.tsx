"use client";

import { cn } from "cn";
import { createContext, use, useEffect, useReducer, useRef, useState } from "react";
import type { ComponentProps, ReactNode, RefObject } from "react";

import { HoseButton } from "./hose-button";
import { HoseCheckbox } from "./hose-checkbox";
import { FACE, hash, hoseNow, isCalm, onHoseFrame, setHoseSpeed } from "./hose-core";
import { HoseInput } from "./hose-input";
import { HoseProgress } from "./hose-progress";
import { HoseRadioGroup } from "./hose-radio-group";
import { HoseRating } from "./hose-rating";
import type { HoseSize } from "./hose-react";
import { HoseSlider } from "./hose-slider";
import { HoseSwitch } from "./hose-switch";
import { HoseTabs } from "./hose-tabs";
import { HoseToaster, hoseToast } from "./hose-toast";
import { HoseTooltip } from "./hose-tooltip";

const PLANS = [
  { label: "Option A", value: "a" },
  { label: "Option B", value: "b" },
] as const;

const SECTIONS = [
  { label: "Home", value: "home" },
  { label: "Profile", value: "profile" },
  { label: "Settings", value: "settings" },
] as const;

const TYPED = "Toot toot!";

const GRID = {
  default: "grid-cols-[repeat(auto-fill,minmax(300px,1fr))]",
  lg: "grid-cols-[repeat(auto-fill,minmax(380px,1fr))]",
  sm: "grid-cols-[repeat(auto-fill,minmax(220px,1fr))]",
};

const noop = () => null;
const VOLUMES = [82, 18, 55] as const;
const SCORES = [5, 1, 3] as const;

interface Values {
  checked: boolean;
  on: boolean;
  plan: string;
  rating: number;
  section: string;
  text: string;
  tip: boolean;
  volume: number;
}

interface State extends Values {
  lines: Readonly<Record<string, string>>;
}

type Action =
  | { type: "line"; id: string; text: string }
  | { type: "set"; values: Partial<Values> }
  | { type: "tour"; step: number };

const INITIAL: State = {
  checked: false,
  lines: {},
  on: false,
  plan: "a",
  rating: 3,
  section: "home",
  text: "",
  tip: false,
  volume: 35,
};

const next = <T,>(list: readonly { value: T }[], current: T) => {
  const i = list.findIndex((item) => item.value === current);

  return list[(i + 1) % list.length]?.value ?? current;
};

const typedAt = (letters: number) => {
  if (letters < TYPED.length) {
    return TYPED.slice(0, letters + 1);
  }

  return letters < 20 ? TYPED : "";
};

const tour = (state: State, step: number) => {
  const beat = Math.floor(step / 4);
  const letters = step % 24;
  const text = typedAt(letters);
  const s = { ...state, text };

  if (step % 4 !== 0) {
    return s;
  }

  switch (beat % 6) {
    case 0: {
      return { ...s, on: !s.on, volume: VOLUMES[(beat / 6) % 3] ?? 35 };
    }

    case 1: {
      return { ...s, checked: !s.checked, plan: next(PLANS, s.plan) };
    }

    case 2: {
      return {
        ...s,
        rating: SCORES[Math.floor(beat / 6) % 3] ?? 3,
        section: next(SECTIONS, s.section),
      };
    }

    case 3: {
      return { ...s, tip: true };
    }

    case 4: {
      return { ...s, on: !s.on, tip: false };
    }

    default: {
      return { ...s, checked: !s.checked, volume: VOLUMES[(beat + 1) % 3] ?? 35 };
    }
  }
};

const reducer = (state: State, action: Action) => {
  if (action.type === "line") {
    return state.lines[action.id] === action.text
      ? state
      : { ...state, lines: { ...state.lines, [action.id]: action.text } };
  }

  if (action.type === "set") {
    return { ...state, ...action.values };
  }

  return tour(state, action.step);
};

const Line = ({ text }: { text: string }) => {
  const [shown, setShown] = useState(() => (isCalm() ? text.length : 0));

  useEffect(() => {
    const timer = setInterval(() => {
      setShown((n) => Math.min(text.length, n + 1));
    }, 16);

    return () => {
      clearInterval(timer);
    };
  }, [text]);

  return (
    <p className="mt-0.5 min-h-[2.5em] text-center text-[18px] leading-[1.25]">
      <span aria-hidden>{text.slice(0, shown)}</span>
      <span className="sr-only" aria-live="polite">
        {text}
      </span>
    </p>
  );
};

type HoseCardAction = (control: string, name: string) => ReactNode;

const CardAction = createContext<HoseCardAction | null>(null);

const Card = ({
  control,
  name,
  tag,
  line,
  showLine,
  children,
}: {
  control: string;
  name: string;
  tag: string;
  line: string | undefined;
  showLine: boolean;
  children: ReactNode;
}) => (
  <section className="flex w-full min-w-0 flex-col items-center">
    <h2 className="text-center text-[23px] leading-[1.1] font-normal">
      <span className="inline-block rounded-[0_0_40%_60%/0_0_3px_2px] border-b-[2.5px] border-[#251d16] px-[3px] pb-px">
        {name}
      </span>
    </h2>
    <p className="mt-[3px] text-center text-[15px] text-[#6f5a40]">&lt;{tag}&gt;</p>
    {use(CardAction)?.(control, name)}
    <div className="grid min-h-[210px] w-full place-items-center">{children}</div>
    {showLine ? <Line key={line} text={line ?? ""} /> : null}
  </section>
);

const LoadingDemo = ({ size, onLine }: { size: HoseSize; onLine: (line: string) => void }) => {
  const [value, setValue] = useState(0);
  const run = useRef({ began: -1, doneAt: -1 });

  useEffect(
    () =>
      onHoseFrame((t) => {
        const r = run.current;

        if (r.began < 0) {
          r.began = t;
        }

        if (r.doneAt >= 0 && t - r.doneAt > 3.4 && !isCalm()) {
          r.began = t;
          r.doneAt = -1;
        }

        const p = Math.min(1, (t - r.began) / 4.4);

        const v =
          p >= 1 ? 100 : Math.floor(Math.min(1, p + 0.045 * Math.sin(p * 15) * (1 - p)) * 50) * 2;

        if (p >= 1 && r.doneAt < 0) {
          r.doneAt = t;
        }

        setValue(v);
      }),
    [],
  );

  return <HoseProgress size={size} value={value} aria-label="Loading" onLine={onLine} />;
};

const useFilm = (enabled: boolean, reel: RefObject<HTMLDivElement | null>) => {
  const grain = useRef<HTMLDivElement>(null);
  const dust = useRef<HTMLCanvasElement>(null);
  const flick = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = dust.current;
    const dg = canvas?.getContext("2d");
    const weave = reel.current;

    if (!enabled || !canvas || !dg) {
      return noop;
    }

    const tile = document.createElement("canvas");

    tile.width = 220;
    tile.height = 220;
    const tg = tile.getContext("2d");

    if (tg) {
      const img = tg.createImageData(220, 220);

      for (let i = 0; i < img.data.length; i += 4) {
        const v = 196 + hash(i * 0.37) * 59;

        img.data[i] = v;
        img.data[i + 1] = v * 0.98;
        img.data[i + 2] = v * 0.94;
        img.data[i + 3] = 255;
      }

      tg.putImageData(img, 0, 0);
      grain.current?.style.setProperty("background-image", `url(${tile.toDataURL("image/png")})`);
    }

    let last = -1;
    let scratch: { x: number; life: number; dark: boolean } | null = null;

    const stop = onHoseFrame((t) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      if (isCalm()) {
        dg.clearRect(0, 0, w, h);
        weave?.style.removeProperty("transform");
        flick.current?.style.setProperty("opacity", "0");

        return;
      }

      const k = Math.floor(t * 12);

      if (k === last) {
        return;
      }

      last = k;

      grain.current?.style.setProperty(
        "background-position",
        `${Math.floor(hash(k * 1.7) * 220)}px ${Math.floor(hash(k * 2.9) * 220)}px`,
      );

      weave?.style.setProperty(
        "transform",
        `translate(${((hash(k * 4.1) - 0.5) * 1.1).toFixed(2)}px, ${((hash(k * 6.3) - 0.5) * 1.5).toFixed(2)}px)`,
      );

      flick.current?.style.setProperty(
        "opacity",
        (hash(k * 8.7) < 0.2 ? 0.035 + hash(k * 3.3) * 0.05 : 0).toFixed(3),
      );

      dg.clearRect(0, 0, w, h);

      if (!scratch && hash(k * 5.9) < 0.05) {
        scratch = {
          dark: hash(k * 2.2) < 0.6,
          life: 3 + Math.floor(hash(k) * 8),
          x: hash(k * 7.7) * w,
        };
      }

      if (scratch) {
        scratch.x += (hash(k * 9.9) - 0.5) * 5;
        dg.strokeStyle = scratch.dark ? "rgba(60,40,25,.38)" : "rgba(255,250,235,.5)";
        dg.lineWidth = 1;
        dg.beginPath();
        dg.moveTo(scratch.x, 0);
        dg.lineTo(scratch.x + (hash(k * 1.3) - 0.5) * 6, h);
        dg.stroke();
        scratch.life -= 1;

        if (scratch.life <= 0) {
          scratch = null;
        }
      }

      const n = hash(k * 3.9) < 0.45 ? 1 + Math.floor(hash(k * 6.1) * 3) : 0;

      dg.fillStyle = "rgba(50,34,20,.55)";

      for (let i = 0; i < n; i += 1) {
        const px = hash(k * 2.3 + i * 7.1) * w;
        const py = hash(k * 5.1 + i * 3.3) * h;
        const r = 0.8 + hash(k + i * 9.7) * 2.2;

        dg.beginPath();
        dg.ellipse(px, py, r, r * (0.6 + hash(i * 4 + k) * 0.8), hash(i + k * 2) * 3, 0, 7);
        dg.fill();
      }
    });

    return () => {
      stop();
      weave?.style.removeProperty("transform");
    };
  }, [enabled, reel]);

  return { dust, flick, grain };
};

interface RubberHoseUiOwnProps {
  /** What sits under each card's title, given the control's registry name and title. */
  action?: HoseCardAction;
  className?: string;
  size?: HoseSize;
  paper?: string;
  film?: boolean;
  tour?: boolean;
  speed?: number;
  lines?: boolean;
  toastMessage?: string;
  tooltipText?: string;
}

type RubberHoseUiProps = Omit<ComponentProps<"div">, keyof RubberHoseUiOwnProps> &
  RubberHoseUiOwnProps;

const RubberHoseUi = ({
  action,
  className,
  size = "default",
  paper = "#ecd7ac",
  film = true,
  tour: touring = true,
  speed = 1,
  lines = true,
  toastMessage = "Saved successfully!",
  tooltipText = "Helpful hint!",
  children,
  style,
  onPointerDown,
  ...props
}: RubberHoseUiProps) => {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const reel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const idleUntil = useRef(0);
  const { dust, flick, grain } = useFilm(film, reel);

  useEffect(() => {
    setHoseSpeed(speed);
  }, [speed]);

  useEffect(() => {
    if (!touring) {
      return noop;
    }

    let step = 0;

    const timer = setInterval(
      () => {
        if (hoseNow() < idleUntil.current || isCalm()) {
          return;
        }

        dispatch({ step, type: "tour" });

        if (step % 24 === 0) {
          button.current?.click();
        }

        if (step % 24 === 12) {
          hoseToast(toastMessage, { duration: 2600 / Math.max(0.25, speed) });
        }

        step += 1;
      },
      300 / Math.max(0.25, speed),
    );

    return () => {
      clearInterval(timer);
    };
  }, [touring, speed, toastMessage]);

  const say = (id: string) => (text: string) => {
    dispatch({ id, text, type: "line" });
  };

  const set = (values: Partial<Values>) => {
    dispatch({ type: "set", values });
  };

  return (
    <CardAction value={action ?? null}>
      <div
        data-slot="rubber-hose-ui"
        className={cn(
          "relative isolate min-h-full w-full overflow-hidden text-[#251d16] [color-scheme:light]",
          className,
        )}
        style={{ background: paper, fontFamily: FACE, ...style }}
        {...props}
        onPointerDown={(e) => {
          onPointerDown?.(e);
          idleUntil.current = hoseNow() + 8;
        }}
      >
        <div ref={reel} className="pb-14">
          {children}
          <div
            className={cn(
              "mx-auto grid max-w-[1480px] justify-items-center px-5 sm:px-8 gap-x-3 gap-y-[22px]",
              GRID[size ?? "default"],
            )}
          >
            <Card
              control="button"
              name="Button"
              tag="HoseButton"
              line={state.lines.button}
              showLine={lines}
            >
              <HoseButton ref={button} size={size} onLine={say("button")}>
                Confirm
              </HoseButton>
            </Card>
            <Card
              control="toggle"
              name="Switch"
              tag="HoseSwitch"
              line={state.lines.switch}
              showLine={lines}
            >
              <HoseSwitch
                size={size}
                aria-label="Lights"
                checked={state.on}
                onCheckedChange={(on) => {
                  set({ on });
                }}
                onLine={say("switch")}
              />
            </Card>
            <Card
              control="slider"
              name="Slider"
              tag="HoseSlider"
              line={state.lines.slider}
              showLine={lines}
            >
              <HoseSlider
                size={size}
                aria-label="Volume"
                value={state.volume}
                onValueChange={(volume) => {
                  set({ volume });
                }}
                onLine={say("slider")}
              />
            </Card>
            <Card
              control="checkbox"
              name="Checkbox"
              tag="HoseCheckbox"
              line={state.lines.checkbox}
              showLine={lines}
            >
              <HoseCheckbox
                size={size}
                aria-label="Remember me"
                checked={state.checked}
                onCheckedChange={(checked) => {
                  set({ checked });
                }}
                onLine={say("checkbox")}
              />
            </Card>
            <Card
              control="radio"
              name="Radio group"
              tag="HoseRadioGroup"
              line={state.lines.radio}
              showLine={lines}
            >
              <HoseRadioGroup
                size={size}
                aria-label="Plan"
                items={PLANS}
                value={state.plan}
                onValueChange={(plan) => {
                  set({ plan });
                }}
                onLine={say("radio")}
              />
            </Card>
            <Card
              control="input"
              name="Input"
              tag="HoseInput"
              line={state.lines.input}
              showLine={lines}
            >
              <HoseInput
                size={size}
                aria-label="Text"
                placeholder="Type something…"
                maxLength={40}
                value={state.text}
                onValueChange={(text) => {
                  set({ text });
                }}
                onLine={say("input")}
              />
            </Card>
            <Card
              control="tabs"
              name="Tabs"
              tag="HoseTabs"
              line={state.lines.tabs}
              showLine={lines}
            >
              <HoseTabs
                size={size}
                aria-label="Sections"
                items={SECTIONS}
                value={state.section}
                onValueChange={(section) => {
                  set({ section });
                }}
                onLine={say("tabs")}
              />
            </Card>
            <Card
              control="progress"
              name="Progress"
              tag="HoseProgress"
              line={state.lines.progress}
              showLine={lines}
            >
              <LoadingDemo size={size} onLine={say("progress")} />
            </Card>
            <Card
              control="rating"
              name="Rating"
              tag="HoseRating"
              line={state.lines.rating}
              showLine={lines}
            >
              <HoseRating
                size={size}
                value={state.rating}
                onValueChange={(rating) => {
                  set({ rating });
                }}
                onLine={say("rating")}
              />
            </Card>
            <Card
              control="toast"
              name="Toast"
              tag="HoseToaster"
              line={state.lines.toast}
              showLine={lines}
            >
              <div className="grid justify-items-center gap-1">
                <HoseToaster size={size} stay onLine={say("toast")} />
                <button
                  type="button"
                  className="min-h-[30px] cursor-pointer rounded-full border-2 border-[#251d16] bg-[#fbe7c0] px-[11px] pt-px pb-[3px] text-[15px] shadow-[0_3px_0_rgba(37,29,22,.25)] hover:bg-[#fff3d6] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#251d16] focus-visible:outline-dashed active:translate-y-[2px] active:shadow-[0_1px_0_rgba(37,29,22,.25)]"
                  onClick={() => {
                    hoseToast(toastMessage);
                  }}
                >
                  Save
                </button>
              </div>
            </Card>
            <Card
              control="tooltip"
              name="Tooltip"
              tag="HoseTooltip"
              line={state.lines.tooltip}
              showLine={lines}
            >
              <HoseTooltip
                size={size}
                content={tooltipText || "Helpful hint!"}
                open={state.tip}
                onOpenChange={(tip) => {
                  set({ tip });
                }}
                onLine={say("tooltip")}
              />
            </Card>
          </div>
        </div>
        {film ? (
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-[radial-gradient(40%_30%_at_18%_22%,rgba(160,110,50,.22),transparent_70%),radial-gradient(35%_28%_at_82%_12%,rgba(150,100,40,.18),transparent_70%),radial-gradient(45%_35%_at_70%_78%,rgba(170,115,55,.2),transparent_70%),radial-gradient(30%_25%_at_25%_85%,rgba(140,95,40,.16),transparent_70%)] mix-blend-multiply" />
            <div ref={grain} className="absolute -inset-[220px] opacity-[.66] mix-blend-multiply" />
            <canvas ref={dust} className="absolute inset-0 size-full mix-blend-multiply" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_78%_74%_at_50%_46%,transparent_52%,rgba(52,30,12,.16)_78%,rgba(30,16,6,.5)_100%)]" />
            <div ref={flick} className="absolute inset-0 bg-[#1c0f05] opacity-0" />
          </div>
        ) : null}
      </div>
    </CardAction>
  );
};

export { RubberHoseUi };

export type { RubberHoseUiProps };
