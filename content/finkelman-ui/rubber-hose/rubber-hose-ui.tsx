"use client";

import { cn } from "cn";
import { useEffect, useReducer, useRef, useState } from "react";
import type { ComponentProps, RefObject } from "react";

import { FinkelmanTile, TILE_GRID, useNear } from "../finkelman-tile";
import { HoseButton } from "./hose-button";
import { HoseCheckbox } from "./hose-checkbox";
import { FACE, hash, hoseNow, isCalm, onHoseFrame } from "./hose-core";
import { HoseInput } from "./hose-input";
import { HoseProgress } from "./hose-progress";
import { HoseRadioGroup } from "./hose-radio-group";
import { HoseRating } from "./hose-rating";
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
const TOAST = "Saved successfully!";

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

type Action = { type: "set"; values: Partial<Values> } | { type: "tour"; step: number };

const INITIAL: Values = {
  checked: false,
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

const tour = (state: Values, step: number) => {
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

const reducer = (state: Values, action: Action) => {
  if (action.type === "set") {
    return { ...state, ...action.values };
  }

  return tour(state, action.step);
};

const LoadingDemo = () => {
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

  return <HoseProgress value={value} aria-label="Loading" />;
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

/** Rubber Hose UI, as React, in the gallery's grid: under old film, and playing itself until touched. */
const RubberHoseUi = ({ className, style, onPointerDown, ...props }: ComponentProps<"div">) => {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const root = useRef<HTMLDivElement>(null);
  const reel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const idleUntil = useRef(0);
  const near = useNear(root);
  const { dust, flick, grain } = useFilm(near, reel);

  useEffect(() => {
    if (!near) {
      return noop;
    }

    let step = 0;

    const timer = setInterval(() => {
      if (hoseNow() < idleUntil.current || isCalm()) {
        return;
      }

      dispatch({ step, type: "tour" });

      if (step % 24 === 0) {
        button.current?.click();
      }

      if (step % 24 === 12) {
        hoseToast(TOAST, { duration: 2600 });
      }

      step += 1;
    }, 300);

    return () => {
      clearInterval(timer);
    };
  }, [near]);

  const set = (values: Partial<Values>) => {
    dispatch({ type: "set", values });
  };

  return (
    <div
      data-slot="rubber-hose-ui"
      className={cn("relative isolate overflow-hidden text-[#251d16]", className)}
      style={{ fontFamily: FACE, ...style }}
      {...props}
      ref={root}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        idleUntil.current = hoseNow() + 8;
      }}
    >
      <div ref={reel} className={TILE_GRID}>
        <FinkelmanTile title="Button" item="rubber-hose-ui/button">
          <HoseButton ref={button}>Confirm</HoseButton>
        </FinkelmanTile>
        <FinkelmanTile title="Switch" item="rubber-hose-ui/toggle">
          <HoseSwitch
            aria-label="Lights"
            checked={state.on}
            onCheckedChange={(on) => {
              set({ on });
            }}
          />
        </FinkelmanTile>
        <FinkelmanTile title="Slider" item="rubber-hose-ui/slider">
          <HoseSlider
            aria-label="Volume"
            value={state.volume}
            onValueChange={(volume) => {
              set({ volume });
            }}
          />
        </FinkelmanTile>
        <FinkelmanTile title="Checkbox" item="rubber-hose-ui/checkbox">
          <HoseCheckbox
            aria-label="Remember me"
            checked={state.checked}
            onCheckedChange={(checked) => {
              set({ checked });
            }}
          />
        </FinkelmanTile>
        <FinkelmanTile title="Radio group" item="rubber-hose-ui/radio">
          <HoseRadioGroup
            aria-label="Plan"
            items={PLANS}
            value={state.plan}
            onValueChange={(plan) => {
              set({ plan });
            }}
          />
        </FinkelmanTile>
        <FinkelmanTile title="Input" item="rubber-hose-ui/input">
          <HoseInput
            aria-label="Text"
            placeholder="Type something…"
            maxLength={40}
            value={state.text}
            onValueChange={(text) => {
              set({ text });
            }}
          />
        </FinkelmanTile>
        <FinkelmanTile title="Tabs" item="rubber-hose-ui/tabs">
          <HoseTabs
            size="sm"
            aria-label="Sections"
            items={SECTIONS}
            value={state.section}
            onValueChange={(section) => {
              set({ section });
            }}
          />
        </FinkelmanTile>
        <FinkelmanTile title="Progress" item="rubber-hose-ui/progress">
          <LoadingDemo />
        </FinkelmanTile>
        <FinkelmanTile title="Rating" item="rubber-hose-ui/rating">
          <HoseRating
            value={state.rating}
            onValueChange={(rating) => {
              set({ rating });
            }}
          />
        </FinkelmanTile>
        <FinkelmanTile title="Toast" item="rubber-hose-ui/toast">
          <div className="grid justify-items-center gap-1">
            <HoseToaster stay />
            <button
              type="button"
              className="min-h-[30px] cursor-pointer rounded-full border-2 border-[#251d16] bg-[#fbe7c0] px-[11px] pt-px pb-[3px] text-[15px] shadow-[0_3px_0_rgba(37,29,22,.25)] hover:bg-[#fff3d6] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#251d16] focus-visible:outline-dashed active:translate-y-[2px] active:shadow-[0_1px_0_rgba(37,29,22,.25)]"
              onClick={() => {
                hoseToast(TOAST);
              }}
            >
              Save
            </button>
          </div>
        </FinkelmanTile>
        <FinkelmanTile title="Tooltip" item="rubber-hose-ui/tooltip">
          <HoseTooltip
            content="Helpful hint!"
            open={state.tip}
            onOpenChange={(tip) => {
              set({ tip });
            }}
          />
        </FinkelmanTile>
      </div>
      {near ? (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(40%_30%_at_18%_22%,rgba(160,110,50,.22),transparent_70%),radial-gradient(35%_28%_at_82%_12%,rgba(150,100,40,.18),transparent_70%),radial-gradient(45%_35%_at_70%_78%,rgba(170,115,55,.2),transparent_70%),radial-gradient(30%_25%_at_25%_85%,rgba(140,95,40,.16),transparent_70%)] mix-blend-multiply" />
          <div ref={grain} className="absolute -inset-[220px] opacity-[.66] mix-blend-multiply" />
          <canvas ref={dust} className="absolute inset-0 size-full mix-blend-multiply" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_78%_74%_at_50%_46%,transparent_52%,rgba(52,30,12,.16)_78%,rgba(30,16,6,.5)_100%)]" />
          <div ref={flick} className="absolute inset-0 bg-[#1c0f05] opacity-0" />
        </div>
      ) : null}
    </div>
  );
};

export { RubberHoseUi };
