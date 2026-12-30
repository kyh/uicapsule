"use client";

import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { cn } from "cn";
import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";

import {
  FPS,
  arm,
  art,
  beat,
  clamp,
  ease,
  faceVersion,
  hash,
  isCalm,
  lerp,
  place,
  ring,
  setType,
  sfx,
  ticks,
  write,
} from "./hose-core";
import { CANVAS, hoseVariants, useChangedAt, useHoseCanvas, useLine } from "./hose-react";
import type { HoseSize } from "./hose-react";

interface HoseToastData {
  brief: string;
}

interface HoseToastOptions {
  duration?: number;
  brief?: string;
}

const manager = ToastPrimitive.createToastManager<HoseToastData>();

/**
 * Sends the toaster a message. `brief` is what gets written on the slice when the message is long;
 * the whole message is announced. `duration` is in milliseconds.
 */
const hoseToast = Object.assign(
  (message: string, { duration = 3600, brief }: HoseToastOptions = {}) => {
    manager.close();

    return manager.add({ data: { brief: brief ?? message }, timeout: duration, title: message });
  },
  {
    dismiss: () => {
      manager.close();
    },
  },
);

interface HoseToasterOwnProps {
  className?: string;
  size?: HoseSize;
  stay?: boolean;
  onLine?: (line: string) => void;
}

type HoseToasterProps = Omit<ComponentProps<"div">, keyof HoseToasterOwnProps> &
  HoseToasterOwnProps;

const W = 300;
const H = 210;
const CX = 150;
const BOT = 206;
const TW = 168;
const TH = (TW * 343) / 460;
const SLOT_X = 0.456;
const SLOT_Y = 0.118;
const SW = 86;
const SH = (SW * 393) / 380;
const SHOW = 0.84;
const WIND = 10;
const RISE = 8;
const NO_SWIPE: ("down" | "left" | "right" | "up")[] = [];

interface Moment {
  at: number;
  calm: boolean;
  d: number;
  k: number;
  up: boolean;
}

const drop = ({ at, calm, d, k, rise0, up }: Moment & { rise0: number }) => {
  if (up) {
    return calm ? 0 : 1 - ease.back(clamp((k + rise0) / rise0));
  }

  if (calm || at < 0) {
    return 1;
  }

  return ease.inOut(clamp((d - 5) / 7));
};

const slice = ({ at, calm, d, k, up }: Moment, out: boolean) => {
  const kk = k - WIND;

  if (out) {
    return calm ? 1 : clamp(kk / 3) + Math.max(0, ring(kk - 3, 12, 0.8, 3)) * 0.1;
  }

  return up || at < 0 ? 0 : clamp(1 - d / 4);
};

const handAt = (out: boolean, wind: boolean, kk: number, bob: number) => {
  if (out) {
    return {
      hx: lerp(110, 104, clamp(kk / 3)),
      hy: BOT - TH * 0.5 - lerp(0, 52, clamp(kk / 3)) - bob * 4,
    };
  }

  return wind ? { hx: 94, hy: BOT - TH * 0.5 + 18 } : { hx: 110, hy: BOT - TH * 0.5 - 6 - bob * 3 };
};

interface ToastText {
  lines: string[];
  size: number;
}

const drawSlice = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rise: number,
  t: number,
  calm: boolean,
  text: ToastText,
) => {
  g.save();
  g.beginPath();
  g.rect(0, -400, W, y + 400);
  g.clip();
  g.translate(x, y - SH * SHOW * rise + SH / 2);
  g.rotate(calm ? 0 : Math.sin(t * 2.1) * 0.012);
  place(g, art("toast"), 0, 0, SW);

  for (const [i, l] of text.lines.entries()) {
    write(g, l, 0, -6 + (i - (text.lines.length - 1) / 2) * text.size * 0.95, text.size, {
      rot: -0.05,
    });
  }

  g.restore();
};

const drawToaster = (
  g: CanvasRenderingContext2D,
  m: Moment & { out: boolean; t: number; text: ToastText },
) => {
  const { calm, k, out, t, up } = m;
  const f = Math.floor(t * FPS);
  const bob = calm ? 0 : beat(t, 0.7);
  const wind = up && k >= 0 && k < WIND && !calm;
  const kk = k - WIND;
  const pop = calm ? 0 : ring(kk, 14, 0.9, 3.6);
  const shake = wind ? (hash(f * 2.3) - 0.5) * 3 : 0;
  const sy = wind ? 0.9 - 0.04 * Math.sin(k * 2) : 1 + 0.16 * pop + 0.03 * bob;
  const sx = wind ? 1.06 : 1 - 0.08 * pop;
  const rise = slice(m, out);
  const sx0 = CX + shake + (SLOT_X - 0.5) * TW * sx;
  const sy0 = BOT - TH * sy * (1 - SLOT_Y);
  const { hx, hy } = handAt(out, wind, kk, bob);
  const glove = wind ? "fist" : "palm";
  const sag = wind ? 10 : -10;
  const turn = wind ? 1 : 0.15;

  arm(g, glove, CX - TW * 0.34 + shake, BOT - TH * 0.34, CX - hx + shake, hy, sag, { turn, w: 28 });
  arm(g, glove, CX + TW * 0.3 + shake, BOT - TH * 0.3, CX + hx + 6 + shake, hy, -sag, {
    turn: -turn,
    w: 28,
  });
  place(g, art(wind ? "toaster-1" : "toaster-0"), CX + shake, BOT, TW, { ay: 1, sx, sy });

  if (rise > 0) {
    drawSlice(g, sx0, sy0, rise, t, calm, m.text);
  }

  if (calm || !out) {
    return;
  }

  if (kk < 7) {
    ticks(
      g,
      sx0,
      sy0 - 10,
      7,
      62 + kk * 3,
      74 + kk * 5,
      -Math.PI * 0.9,
      -Math.PI * 0.1,
      2.4,
      Math.floor(kk / 2),
    );
  }

  sfx(g, art("sfx-ding"), 252, 38, 82, Math.floor(kk / 2), 0.6, false, 0.08);
};

const Toaster = ({ className, size, stay = false, onLine, ...props }: HoseToasterProps) => {
  const { toasts } = ToastPrimitive.useToastManager<HoseToastData>();
  const active = toasts.find((toast) => toast.transitionStatus !== "ending");
  const id = active?.id ?? "";
  const changed = useChangedAt(id);
  const say = useLine(onLine);
  const text = useRef({ brief: "", face: -1, lines: new Array<string>(), size: 25, told: false });
  const brief = active?.data?.brief ?? "";

  useEffect(() => {
    if (brief) {
      text.current = { brief, face: -1, lines: [], size: 25, told: false };
    }
  }, [brief]);

  useEffect(() => {
    if (id) {
      say("Hold on. He’s warming up.");
    } else if (changed.current.prev) {
      say("Gone. He’ll make another if you ask.");
    } else {
      say("He does the notifying around here.");
    }
  }, [id, changed, say]);

  const { canvasRef } = useHoseCanvas(W, H, (g, t) => {
    const calm = isCalm();
    const up = id !== "";
    const { at } = changed.current;
    const rise0 = stay ? 0 : RISE;
    const k = up ? (t - at) * FPS - rise0 : -99;
    const d = up ? 0 : (t - at) * FPS;
    const out = up && (calm || k >= WIND);
    const tx = text.current;

    if (tx.face !== faceVersion()) {
      const set = setType(tx.brief, SW * 0.72, 25, 2);

      tx.face = faceVersion();
      tx.lines = set.lines;
      tx.size = set.size;
    }

    if (out && !tx.told) {
      tx.told = true;
      say(`${tx.brief} It says so on the toast.`);
    }

    const off = stay ? 0 : drop({ at, calm, d, k, rise0, up });

    if (off >= 1) {
      return;
    }

    g.save();
    g.translate(0, off * (TH + 34));
    drawToaster(g, { at, calm, d, k, out, t, text: tx, up });
    g.restore();
  });

  return (
    <div
      data-slot="hose-toaster"
      className={cn(hoseVariants({ size }), "pointer-events-none aspect-[300/210]", className)}
      {...props}
    >
      <canvas ref={canvasRef} aria-hidden className={CANVAS} />
      <ToastPrimitive.Viewport className="absolute inset-0">
        {toasts.map((toast) => (
          <ToastPrimitive.Root
            key={toast.id}
            toast={toast}
            swipeDirection={NO_SWIPE}
            data-slot="hose-toast"
            className="absolute inset-0"
          >
            <ToastPrimitive.Title className="sr-only" />
            <ToastPrimitive.Close
              aria-label="Dismiss"
              className="pointer-events-auto absolute inset-x-[20%] top-[30%] bottom-0 cursor-pointer rounded-[22px] outline-none focus-visible:outline-[3px] focus-visible:outline-[#251d16] focus-visible:outline-dashed"
            />
          </ToastPrimitive.Root>
        ))}
      </ToastPrimitive.Viewport>
    </div>
  );
};

/**
 * The toaster: put one where toasts should appear and call `hoseToast("Saved!")`. With `stay`
 * he is always there; without it he hops up for each toast and sinks away after.
 */
const HoseToaster = (props: HoseToasterProps) => (
  <ToastPrimitive.Provider toastManager={manager} limit={1}>
    <Toaster {...props} />
  </ToastPrimitive.Provider>
);

export { HoseToaster, hoseToast };
