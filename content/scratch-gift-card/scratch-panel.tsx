"use client";

import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState } from "react";
import type { ComponentProps, PointerEvent, Ref } from "react";
import { Button } from "@base-ui/react/button";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { cn } from "cn";

import { createFoilEngine, CRUMB_ROOM } from "./foil-engine";
import type { FoilEngine, FoilSettings } from "./foil-engine";

const COIN = 58;
const KEYBOARD_SWEEP_MS = 1100;

export interface ScratchPanelActions {
  cancel: () => void;
  reset: () => void;
  reveal: (duration?: number) => void;
}

export interface ScratchPanelProps {
  actionsRef?: Ref<ScratchPanelActions>;
  brushSize?: number;
  coin?: boolean;
  crumbs?: number;
  foil?: string;
  label?: string;
  onRevealedChange?: (revealed: boolean) => void;
  threshold?: number;
}

const Coin = () => (
  <svg aria-hidden className="size-full" viewBox="0 0 64 64">
    <defs>
      <linearGradient id="scratch-coin-face" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#f6e3b4" />
        <stop offset="0.45" stopColor="#d3a95c" />
        <stop offset="1" stopColor="#9a6f2e" />
      </linearGradient>
      <linearGradient id="scratch-coin-well" x1="1" x2="0" y1="1" y2="0">
        <stop offset="0" stopColor="#efd59a" />
        <stop offset="1" stopColor="#b98a42" />
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" fill="#8a6127" r="31" />
    <circle
      cx="32"
      cy="32"
      fill="none"
      r="29.8"
      stroke="#e6c581"
      strokeDasharray="1.4 1.7"
      strokeWidth="2.4"
    />
    <circle cx="32" cy="32" fill="url(#scratch-coin-face)" r="28.5" />
    <circle cx="32" cy="32" fill="url(#scratch-coin-well)" r="23.5" />
    <path
      d="M32 17.5 36.3 27.7 46.5 32 36.3 36.3 32 46.5 27.7 36.3 17.5 32 27.7 27.7Z"
      fill="#c89a4d"
      stroke="#8f662a"
      strokeLinejoin="round"
      strokeWidth="1.2"
    />
    <path
      d="M9 26A24 24 0 0 1 30 8.2"
      fill="none"
      stroke="#fff6db"
      strokeLinecap="round"
      strokeOpacity="0.85"
      strokeWidth="2"
    />
  </svg>
);

const pointOf = (event: PointerEvent<HTMLElement>) => {
  const rect = event.currentTarget.getBoundingClientRect();
  const scale = rect.width / Math.max(1, event.currentTarget.offsetWidth);

  return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale };
};

export const ScratchPanel = ({
  actionsRef,
  brushSize = 24,
  children,
  className,
  coin = true,
  crumbs = 1,
  foil = "#d1d1d6",
  label = "Gently scratch to reveal code",
  onRevealedChange,
  threshold = 0.45,
  ...props
}: ScratchPanelProps & Omit<ComponentProps<"div">, keyof ScratchPanelProps>) => {
  const reduced = useReducedMotion() === true;
  const [revealed, setRevealed] = useState(false);
  const foilRef = useRef<HTMLCanvasElement>(null);
  const crumbRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FoilEngine>(null);

  const settingsRef = useRef<FoilSettings>({ brushSize, crumbs, foil, label, reduced, threshold });

  const coinX = useMotionValue(0);
  const coinY = useMotionValue(0);
  const coinShown = useMotionValue(0);
  const coinOpacity = useSpring(coinShown, { bounce: 0, visualDuration: 0.18 });
  const coinScale = useTransform(coinOpacity, [0, 1], [0.8, 1]);
  const lean = useSpring(coinX, { damping: 18, stiffness: 160 });

  const coinTilt = useTransform(() =>
    Math.max(-16, Math.min(16, (coinX.get() - lean.get()) * 0.35)),
  );

  const showTip = useEffectEvent((tip: { x: number; y: number } | null) => {
    if (tip) {
      coinX.set(tip.x);
      coinY.set(tip.y);
    }

    coinShown.set(tip && coin ? 1 : 0);
  });

  const finishReveal = useEffectEvent(() => {
    onRevealedChange?.(true);
    setRevealed(true);
  });

  useEffect(() => {
    const painted = settingsRef.current;
    const engine = engineRef.current;

    settingsRef.current = { brushSize, crumbs, foil, label, reduced, threshold };

    if (engine?.isRevealed() === false && (painted.foil !== foil || painted.label !== label)) {
      engine.lay();
    }
  }, [brushSize, crumbs, foil, label, reduced, threshold]);

  useEffect(() => {
    const foilCanvas = foilRef.current;
    const crumbCanvas = crumbRef.current;

    if (!foilCanvas || !crumbCanvas) {
      return () => null;
    }

    const engine = createFoilEngine({
      crumbCanvas,
      foilCanvas,
      onReveal: () => {
        finishReveal();
      },
      onTip: (tip) => {
        showTip(tip);
      },
      settings: () => settingsRef.current,
    });

    const relay = () => {
      if (!engine.isRevealed()) {
        engine.lay();
      }
    };

    const observer = new ResizeObserver(relay);

    engineRef.current = engine;
    observer.observe(foilCanvas);
    document.fonts.addEventListener("loadingdone", relay);

    return () => {
      document.fonts.removeEventListener("loadingdone", relay);
      observer.disconnect();
      engine.destroy();
    };
  }, []);

  useImperativeHandle(
    actionsRef,
    () => ({
      cancel: () => {
        engineRef.current?.cancel();
      },
      reset: () => {
        engineRef.current?.cancel();
        engineRef.current?.lay();
        foilRef.current?.animate(
          [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }],
          {
            duration: settingsRef.current.reduced ? 0 : 520,
            easing: "cubic-bezier(0.65, 0, 0.35, 1)",
          },
        );
        coinShown.set(0);
        onRevealedChange?.(false);
        setRevealed(false);
      },
      reveal: (duration = KEYBOARD_SWEEP_MS) => {
        engineRef.current?.reveal(duration);
      },
    }),
    [coinShown, onRevealedChange],
  );

  const showCoinAt = (point: { x: number; y: number }) => {
    if (coinShown.get() === 0) {
      lean.jump(point.x);
    }

    coinX.set(point.x);
    coinY.set(point.y);
    coinShown.set(coin ? 1 : 0);
  };

  const trackCoin = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "touch") {
      showCoinAt(pointOf(event));
    }
  };

  return (
    <div
      className={cn("relative h-[180px] w-full", className)}
      {...props}
      data-slot="scratch-panel"
    >
      <div className="@container absolute inset-0 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-[inset_0_2px_10px_rgb(0_0_0/0.06)]">
        <div
          className="absolute inset-0"
          data-revealed={revealed ? "" : undefined}
          data-slot="scratch-panel-content"
          inert={!revealed}
        >
          {children}
        </div>
        <canvas
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full drop-shadow-[0_1px_1px_rgb(0_0_0/0.22)] transition-opacity duration-300"
          ref={foilRef}
        />
      </div>
      {revealed ? null : (
        <Button
          aria-label={label}
          className={cn(
            "absolute inset-0 touch-none rounded-2xl outline-0 select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600",
            coin ? "cursor-none" : "cursor-crosshair",
          )}
          data-slot="scratch-panel-foil"
          onClick={(event) => {
            if (event.detail === 0) {
              engineRef.current?.reveal(KEYBOARD_SWEEP_MS);
            }
          }}
          onPointerCancel={() => {
            engineRef.current?.end();
          }}
          onPointerDown={(event) => {
            if (event.button === 0) {
              event.currentTarget.setPointerCapture(event.pointerId);
              trackCoin(event);
              engineRef.current?.begin(pointOf(event));
            }
          }}
          onPointerEnter={(event) => {
            engineRef.current?.cancel();
            trackCoin(event);
          }}
          onPointerLeave={() => {
            coinShown.set(0);
          }}
          onPointerMove={(event) => {
            trackCoin(event);
            engineRef.current?.move(pointOf(event));
          }}
          onPointerUp={() => {
            engineRef.current?.end();
          }}
        />
      )}
      <canvas
        aria-hidden
        className="pointer-events-none absolute z-10"
        ref={crumbRef}
        style={{
          height: `calc(100% + ${String(CRUMB_ROOM.top + CRUMB_ROOM.bottom)}px)`,
          left: -CRUMB_ROOM.side,
          top: -CRUMB_ROOM.top,
          width: `calc(100% + ${String(CRUMB_ROOM.side * 2)}px)`,
        }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute z-20 origin-bottom-left drop-shadow-[0_6px_8px_rgb(60_40_10/0.35)]"
        data-slot="scratch-panel-coin"
        style={{
          height: COIN,
          left: -COIN * 0.15,
          opacity: coinOpacity,
          rotate: coinTilt,
          scale: coinScale,
          top: -COIN * 0.85,
          width: COIN,
          x: coinX,
          y: coinY,
        }}
      >
        <Coin />
      </motion.div>
    </div>
  );
};
