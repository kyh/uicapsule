"use client";

import type {
  ComponentProps,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { cn } from "cn";

import { useReducedMotion } from "./use-reduced-motion";

import type { DesktopTile, DockAppId } from "./desktop-data";
import type { OpenWindow, WindowCtx, WindowKind } from "./window-types";

import {
  AppGlyph,
  BellSlashGlyph,
  IOSBatteryGlyph,
  MacBatteryGlyph,
  SignalBarsGlyph,
  WifiGlyph,
} from "./app-icons";
import {
  DOCK_APPS,
  FILES,
  GROUP_APPS,
  HERO_FILE,
  MOBILE_PRIMARY,
  TILES,
  tileId,
  tileName,
  tilePos,
  veilGradient,
  wallpaperGradient,
} from "./desktop-data";
import { WindowView } from "./window-bodies";
import { PhotoLightbox } from "./window-frame";
import { DEFAULT_WINDOW_SIZES } from "./window-types";

const noop = () => null;

const DOCK_SIZE_LERP = 0.28;
const DOCK_CURSOR_LERP = 0.22;
const MOBILE_ICON_BASE = 72;

const MOBILE_TILE_RATIO = 64 / 78;
const FEATURED_SIZE = 180;
const TILE_EDGE_MARGIN = 4;
const REEL_FRAME_MS = 100;
const REEL_DELAY_MS = 250;
const PRELOAD_CAP_MS = 1400;

const HERO_ID = HERO_FILE.id;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const topZ = (wins: readonly OpenWindow[]) => Math.max(100, ...wins.map((win) => win.z));

const topWindow = (wins: readonly OpenWindow[]) => {
  let top: OpenWindow | undefined;

  for (const win of wins) {
    if (top === undefined || win.z > top.z) {
      top = win;
    }
  }

  return top;
};

const DOCK_SHADOW =
  "0 30px 80px -20px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.32), inset 0 -1px 0 rgba(0,0,0,0.18)";

const SCOPED_CSS = `
.dos-scroll { scrollbar-width: thin; scrollbar-color: rgba(0,0,0,0.22) transparent; }
.dos-scroll::-webkit-scrollbar { width: 11px; height: 11px; }
.dos-scroll::-webkit-scrollbar-track { background: transparent; }
.dos-scroll::-webkit-scrollbar-thumb {
  background: rgba(0,0,0,0.22);
  border-radius: 999px;
  border: 3px solid transparent;
  background-clip: content-box;
}
/* Same metrics, inverted thumb — for the terminal and the mobile springboard,
   which scroll over near-black surfaces. */
.dos-scroll-dark { scrollbar-color: rgba(255,255,255,0.22) transparent; }
.dos-scroll-dark::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.22); background-clip: content-box; }
@keyframes dos-blink { 0%, 49% { opacity: 1 } 50%, 100% { opacity: 0 } }
.dos-caret { animation: dos-blink 1.06s steps(1, end) infinite; }
@media (prefers-reduced-motion: reduce) { .dos-caret { animation: none } }
`;

interface TilePosition {
  x: number;
  y: number;
  z: number;
}

interface DragState {
  id: string | null;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  moved: boolean;
  pointerId: number;
  el: HTMLDivElement | null;
  maxX: number;
  maxY: number;
  lastX: number;
  lastY: number;
}

const IDLE_DRAG: DragState = {
  el: null,
  id: null,
  lastX: 0,
  lastY: 0,
  maxX: 0,
  maxY: 0,
  moved: false,
  originX: 0,
  originY: 0,
  pointerId: -1,
  startX: 0,
  startY: 0,
};

const endTileGesture = (drag: DragState, pointerId: number) => {
  const { el } = drag;
  Object.assign(drag, IDLE_DRAG);

  if (el && el.hasPointerCapture(pointerId)) {
    el.releasePointerCapture(pointerId);
  }

  return el;
};

interface OpenSpec {
  kind: WindowKind;
  fileId?: string;
  folderName?: string;
}

/** Every prop is optional; the defaults are the gallery's look. */
export interface DesktopOSProps {
  /** Play the boot sequence on mount; off lands straight on the finished desktop. */
  readonly boot?: boolean;
  /** Boot timeline multiplier: 2 plays it twice as fast. */
  readonly bootSpeed?: number;
  /** Desktop thumbnail edge in px (phones scale it by 64/78). */
  readonly iconSize?: number;
  /** Resting dock icon edge in px. */
  readonly dockIconSize?: number;
  /** Extra px an icon grows directly under the cursor; 0 turns magnification off. */
  readonly dockMagnification?: number;
  /** Distance in px from the cursor at which magnification fades to nothing. */
  readonly dockReach?: number;
  /** Selected icon label fill. */
  readonly accent?: string;
  readonly glowLeft?: string;
  readonly glowRight?: string;
  readonly rays?: boolean;
  /** Vignette alpha at the corners, 0–1. */
  readonly vignette?: number;
  /** Bold app name at the left of the menu bar. */
  readonly appName?: string;
  readonly time?: string;
  /** Weekday shown before the time on the desktop menu bar. */
  readonly weekday?: string;
  /** Dock app to launch once the boot settles. */
  readonly openOnBoot?: DockAppId;
}

const bootTimeScale = (bootSpeed = 1) => clamp(bootSpeed, 0.1, 10);

const resolveConfig = ({
  boot = true,
  iconSize = 78,
  dockIconSize = 56,
  dockMagnification = 40,
  dockReach = 140,
  accent = "#3b82f6",
  glowLeft = "#2b3d74",
  glowRight = "#4a2a63",
  rays = true,
  vignette = 0.35,
  appName = "Finder",
  time = "14:08",
  weekday = "Wed",
  openOnBoot,
}: DesktopOSProps) => ({
  accent,
  appName,
  boot,
  clockLabel: [weekday, time].filter(Boolean).join(" "),
  dockIconMax: dockIconSize + Math.max(0, dockMagnification),
  dockIconSize,
  dockReach: Math.max(1, dockReach),
  iconSize,
  mobileTileSize: Math.round(iconSize * MOBILE_TILE_RATIO),
  openOnBoot,
  tileBoxH: iconSize + 24,
  tileBoxW: Math.max(96, iconSize + 18),
  time,
  veil: veilGradient(clamp(vignette, 0, 1)),
  wallpaper: wallpaperGradient({ glowLeft, glowRight, rays }),
});

export const DesktopOS = ({
  accent: accentProp,
  appName: appNameProp,
  boot: bootProp,
  bootSpeed: bootSpeedProp,
  dockIconSize: dockIconSizeProp,
  dockMagnification: dockMagnificationProp,
  dockReach: dockReachProp,
  glowLeft: glowLeftProp,
  glowRight: glowRightProp,
  iconSize: iconSizeProp,
  openOnBoot: openOnBootProp,
  rays: raysProp,
  time: timeProp,
  vignette: vignetteProp,
  weekday: weekdayProp,
  className,
  style,
  ...props
}: DesktopOSProps & Omit<ComponentProps<"main">, keyof DesktopOSProps | "ref">) => {
  const {
    accent,
    appName,
    boot,
    clockLabel,
    dockIconMax,
    dockIconSize,
    dockReach,
    iconSize,
    mobileTileSize,
    openOnBoot,
    tileBoxH,
    tileBoxW,
    time,
    veil,
    wallpaper,
  } = resolveConfig({
    accent: accentProp,
    appName: appNameProp,
    boot: bootProp,
    dockIconSize: dockIconSizeProp,
    dockMagnification: dockMagnificationProp,
    dockReach: dockReachProp,
    glowLeft: glowLeftProp,
    glowRight: glowRightProp,
    iconSize: iconSizeProp,
    openOnBoot: openOnBootProp,
    rays: raysProp,
    time: timeProp,
    vignette: vignetteProp,
    weekday: weekdayProp,
  });

  const timeScale = bootTimeScale(bootSpeedProp);
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [seeded, setSeeded] = useState(false);
  const [tilePositions, setTilePositions] = useState<Record<string, TilePosition>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();
  const skipBoot = reducedMotion || !boot;
  const [animatedEntranceDone, setAnimatedEntranceDone] = useState(false);
  const entranceDone = skipBoot || animatedEntranceDone;
  const [windows, setWindows] = useState<readonly OpenWindow[]>([]);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [groupPanelOpen, setGroupPanelOpen] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const wallpaperWrapRef = useRef<HTMLDivElement>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const featuredThumbRef = useRef<HTMLDivElement>(null);
  const featuredImgRef = useRef<HTMLImageElement>(null);
  const groupBackdropRef = useRef<HTMLDivElement>(null);
  const groupPanelRef = useRef<HTMLDivElement>(null);

  const tileRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const tilePositionsRef = useRef<Record<string, TilePosition>>({});
  const isMobileRef = useRef(false);
  const winCounter = useRef(0);
  const entranceStartedRef = useRef(false);
  const bootAppOpenedRef = useRef(false);
  const entranceFinishedRef = useRef(false);

  const dockIconEls = useRef<Map<DockAppId, HTMLDivElement>>(new Map());
  const dockIconSizes = useRef<Map<DockAppId, number>>(new Map());
  const dockCursor = useRef({ active: false, smooth: -9999, x: -9999 });
  const dockSettling = useRef(false);
  const rafId = useRef<number | null>(null);

  const dragRef = useRef<DragState>({ ...IDLE_DRAG });

  const openWindow = (spec: OpenSpec) => {
    const sec = sectionRef.current;
    const sw = sec?.clientWidth ?? 1280;
    const sh = sec?.clientHeight ?? 800;
    const base = DEFAULT_WINDOW_SIZES[spec.kind];

    let w: number;
    let h: number;
    let x: number;
    let y: number;

    if (isMobileRef.current) {
      w = Math.max(200, sw - 32);
      h = Math.max(220, sh - 60 - 128);
      x = 16;
      y = 60;
    } else {
      w = Math.min(base.w, Math.max(280, sw - 32));
      h = Math.min(base.h, Math.max(200, sh - 140));
      const offset = Math.min(windows.length, 5) * 28;
      x = clamp((sw - w) / 2 - 40 + offset, 8, Math.max(8, sw - w - 8));
      y = clamp(Math.max(28, (sh - h) / 2 - 40) + offset, 28, Math.max(28, sh - h - 8));
    }

    const uid = winCounter.current + 1;
    winCounter.current = uid;

    setWindows((prev) => {
      const z = topZ(prev) + 1;

      return [
        ...prev,
        {
          fileId: spec.fileId,
          folderName: spec.folderName,
          h,
          kind: spec.kind,
          uid,
          w,
          x,
          y,
          z,
        },
      ];
    });
  };

  const closeWindow = useCallback((uid: number) => {
    setWindows((prev) => prev.filter((win) => win.uid !== uid));
  }, []);

  const focusWindow = (uid: number) => {
    setWindows((prev) => {
      const max = topZ(prev);

      if (prev.some((win) => win.uid === uid && win.z === max)) {
        return prev;
      }

      return prev.map((win) => (win.uid === uid ? { ...win, z: max + 1 } : win));
    });
  };

  const moveWindow = (uid: number, x: number, y: number) => {
    setWindows((prev) => prev.map((win) => (win.uid === uid ? { ...win, x, y } : win)));
  };

  const ctx: WindowCtx = {
    isMobile,
    openLightbox: (src) => {
      setLightbox(src);
    },
    openQuickLook: (fileId) => {
      openWindow({ fileId, kind: "quicklook" });
    },
  };

  const openTile = (tile: DesktopTile) => {
    if (tile.kind === "folder") {
      openWindow({ folderName: tile.name, kind: "finder" });
    } else {
      openWindow({ fileId: tile.file.id, kind: "quicklook" });
    }
  };

  const handleDockApp = (id: DockAppId) => {
    switch (id) {
      case "files": {
        openWindow({ folderName: "Archive", kind: "finder" });
        break;
      }

      case "preview": {
        openWindow({ fileId: HERO_ID, kind: "quicklook" });
        break;
      }

      case "photos": {
        openWindow({ kind: "photos" });
        break;
      }

      case "notes": {
        openWindow({ kind: "notes" });
        break;
      }

      case "terminal": {
        openWindow({ kind: "terminal" });
        break;
      }

      case "trash": {
        openWindow({ folderName: "Trash", kind: "finder" });
        break;
      }

      default: {
        break;
      }
    }
  };

  const tileBounds = useCallback((boxW: number, boxH: number) => {
    const sec = sectionRef.current;
    const vw = sec?.clientWidth ?? 1280;
    const vh = sec?.clientHeight ?? 800;
    const dock = dockRef.current;

    const floor =
      sec && dock ? dock.getBoundingClientRect().top - sec.getBoundingClientRect().top : vh;

    return {
      maxX: Math.max(TILE_EDGE_MARGIN, vw - boxW - TILE_EDGE_MARGIN),
      maxY: Math.max(TILE_EDGE_MARGIN, floor - boxH - TILE_EDGE_MARGIN),
    };
  }, []);

  const seedPositions = useCallback(
    (boxW: number, boxH: number) => {
      const sec = sectionRef.current;
      const vw = sec?.clientWidth ?? 1280;
      const vh = sec?.clientHeight ?? 800;
      const bounds = tileBounds(boxW, boxH);

      setTilePositions((prev) => {
        const next: Record<string, TilePosition> = {};

        for (const [i, tile] of TILES.entries()) {
          const id = tileId(tile);
          const seed = tilePos(tile);
          const existing = prev[id];
          const baseX = existing ? existing.x : (seed.xPct / 100) * vw;
          const baseY = existing ? existing.y : (seed.yPct / 100) * vh;
          next[id] = {
            x: clamp(baseX, TILE_EDGE_MARGIN, bounds.maxX),
            y: clamp(baseY, TILE_EDGE_MARGIN, bounds.maxY),
            z: existing ? existing.z : 10 + i,
          };
        }

        return next;
      });
      setSeeded(true);
    },
    [tileBounds],
  );

  useEffect(() => {
    isMobileRef.current = window.matchMedia("(max-width: 767px)").matches;
    setIsMobile(isMobileRef.current);

    const wrap = wallpaperWrapRef.current;

    if (wrap && boot && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (isMobileRef.current) {
        gsap.set(wrap, { opacity: 0 });
      } else {
        gsap.set(wrap, { filter: "blur(24px)", scale: 1.04 });
      }
    }

    setMounted(true);
  }, [boot]);

  useEffect(() => {
    if (!mounted) {
      return noop;
    }

    seedPositions(tileBoxW, tileBoxH);

    const mq = window.matchMedia("(max-width: 767px)");

    const onChange = () => {
      isMobileRef.current = mq.matches;
      setIsMobile(mq.matches);
      seedPositions(tileBoxW, tileBoxH);
    };

    const onResize = () => {
      seedPositions(tileBoxW, tileBoxH);
    };

    mq.addEventListener("change", onChange);
    window.addEventListener("resize", onResize);

    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("resize", onResize);
    };
  }, [mounted, seedPositions, tileBoxW, tileBoxH]);

  useEffect(() => {
    tilePositionsRef.current = tilePositions;
  }, [tilePositions]);

  useEffect(() => {
    if (!mounted || !seeded) {
      return noop;
    }

    if (entranceStartedRef.current || entranceFinishedRef.current) {
      return noop;
    }

    const sec = sectionRef.current;

    if (!sec) {
      return noop;
    }

    entranceStartedRef.current = true;

    const wrap = wallpaperWrapRef.current;
    const menu = menuBarRef.current;
    const dock = dockRef.current;
    const thumb = featuredThumbRef.current;

    let cancelled = false;
    let timeline: ReturnType<typeof gsap.timeline> | null = null;
    let reelTimeout: number | null = null;
    let reelInterval: number | null = null;
    let capTimeout: number | null = null;

    if (skipBoot) {
      if (wrap) {
        gsap.set(wrap, { filter: "none", opacity: 1, scale: 1 });
      }

      if (menu) {
        gsap.set(menu, { opacity: 1, y: 0 });
      }

      if (dock) {
        gsap.set(dock, { opacity: 1, y: 0 });
      }

      for (const el of tileRefs.current.values()) {
        gsap.set(el, { opacity: 1 });
      }

      return () => {
        entranceStartedRef.current = false;
      };
    }

    const runMobile = () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } }).timeScale(timeScale);
      timeline = tl;

      if (wrap) {
        tl.fromTo(wrap, { opacity: 0, scale: 1.04 }, { duration: 0.45, opacity: 1, scale: 1 }, 0);
      }

      if (menu) {
        tl.fromTo(menu, { opacity: 0, y: -28 }, { duration: 0.45, opacity: 1, y: 0 }, 0.05);
      }

      for (const [i, tile] of TILES.entries()) {
        const el = tileRefs.current.get(tileId(tile));

        if (!el) {
          continue;
        }

        tl.fromTo(
          el,
          { opacity: 0, scale: 0.94, y: 10 },
          { duration: 0.5, opacity: 1, scale: 1, y: 0 },
          0.2 + 0.04 * (i % 10),
        );
      }

      if (dock) {
        tl.fromTo(dock, { opacity: 0, y: 60 }, { duration: 0.5, opacity: 1, y: 0 }, 0.35);
      }

      tl.call(
        () => {
          entranceFinishedRef.current = true;
          setAnimatedEntranceDone(true);
        },
        undefined,
        1,
      );
    };

    const runDesktop = () => {
      const positions = tilePositionsRef.current;
      const sw = sec.clientWidth;
      const sh = sec.clientHeight;
      const heroPos = positions[HERO_ID];
      const heroEl = tileRefs.current.get(HERO_ID);
      const boxW = heroEl?.offsetWidth ?? 96;
      const heroSize = heroEl?.firstElementChild?.getBoundingClientRect().height ?? 78;
      const centreX = sw / 2 - boxW / 2;
      const centreY = sh / 2 - (heroSize + 38) / 2;

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } }).timeScale(timeScale);
      timeline = tl;

      if (wrap) {
        tl.set(wrap, { filter: "blur(24px)", scale: 1.04 }, 0);
        tl.to(wrap, { duration: 0.4, filter: "blur(0px)", scale: 1 }, 0.95);
      }

      if (thumb) {
        gsap.set(thumb, { xPercent: -50, yPercent: -50 });
        tl.fromTo(
          thumb,
          { filter: "blur(8px)", opacity: 0, scale: 0.85, y: 320 },
          { duration: 0.5, filter: "blur(0px)", opacity: 1, scale: 1, y: 0 },
          0,
        );
      }

      for (const [i, tile] of TILES.entries()) {
        const id = tileId(tile);

        if (id === HERO_ID) {
          continue;
        }

        const el = tileRefs.current.get(id);
        const pos = positions[id];

        if (!el || !pos) {
          continue;
        }

        tl.fromTo(
          el,
          {
            filter: "blur(8px)",
            opacity: 0,
            scale: 0.35,
            x: centreX,
            y: centreY,
          },
          {
            duration: 0.55,
            filter: "blur(0px)",
            opacity: 1,
            scale: 1,
            x: pos.x,
            y: pos.y,
          },
          1.15 + 0.02 * (i % 10),
        );
      }

      if (thumb && heroPos) {
        tl.to(
          thumb,
          {
            duration: 0.36,
            ease: "power3.inOut",
            scale: heroSize / FEATURED_SIZE,
            x: heroPos.x + boxW / 2 - sw / 2,
            y: heroPos.y + heroSize / 2 - sh / 2,
          },
          1.3,
        );
      }

      if (thumb) {
        tl.to(thumb, { duration: 0.15, opacity: 0 }, 1.66);
      }

      if (heroEl) {
        tl.to(heroEl, { duration: 0.15, opacity: 1 }, 1.66);
      }

      if (menu) {
        tl.fromTo(menu, { opacity: 0, y: -32 }, { duration: 0.5, opacity: 1, y: 0 }, 1.75);
      }

      if (dock) {
        tl.fromTo(dock, { opacity: 0, y: 80 }, { duration: 0.55, opacity: 1, y: 0 }, 1.9);
      }

      tl.call(
        () => {
          entranceFinishedRef.current = true;
          setAnimatedEntranceDone(true);
        },
        undefined,
        2.15,
      );

      const reel = FILES.map((file) => file.thumb);
      let frame = 0;
      reelTimeout = window.setTimeout(() => {
        reelInterval = window.setInterval(() => {
          frame += 1;
          const img = featuredImgRef.current;
          const next = reel[frame];

          if (next === undefined) {
            if (reelInterval !== null) {
              window.clearInterval(reelInterval);
            }

            if (img) {
              img.src = HERO_FILE.thumb;
            }

            return;
          }

          if (img) {
            img.src = next;
          }
        }, REEL_FRAME_MS / timeScale);
      }, REEL_DELAY_MS / timeScale);
    };

    const start = () => {
      if (cancelled) {
        return;
      }

      if (isMobileRef.current) {
        runMobile();
      } else {
        runDesktop();
      }
    };

    let pending = FILES.length;
    let launched = false;

    const launch = () => {
      if (launched || cancelled) {
        return;
      }

      launched = true;
      start();
    };

    const settle = () => {
      pending -= 1;

      if (pending <= 0) {
        launch();
      }
    };

    for (const file of FILES) {
      const img = new Image();
      img.addEventListener("load", settle, { once: true });
      img.addEventListener("error", settle, { once: true });
      img.src = file.thumb;
    }

    capTimeout = window.setTimeout(launch, PRELOAD_CAP_MS);

    return () => {
      cancelled = true;
      entranceStartedRef.current = false;
      timeline?.kill();

      if (reelTimeout !== null) {
        window.clearTimeout(reelTimeout);
      }

      if (reelInterval !== null) {
        window.clearInterval(reelInterval);
      }

      if (capTimeout !== null) {
        window.clearTimeout(capTimeout);
      }
    };
  }, [mounted, seeded, skipBoot, timeScale]);

  useEffect(() => {
    if (!seeded || !entranceDone || openOnBoot === undefined || bootAppOpenedRef.current) {
      return;
    }

    bootAppOpenedRef.current = true;
    handleDockApp(openOnBoot);
  });

  useEffect(() => {
    const tick = () => {
      const cursor = dockCursor.current;

      if (!isMobileRef.current && (cursor.active || dockSettling.current)) {
        cursor.smooth += (cursor.x - cursor.smooth) * DOCK_CURSOR_LERP;

        let settled = true;

        for (const [id, el] of dockIconEls.current) {
          const rect = el.getBoundingClientRect();
          const centre = rect.left + rect.width / 2;
          const dist = Math.abs(cursor.smooth - centre);
          const t = Math.max(0, 1 - dist / dockReach);
          const falloff = t * t * (3 - 2 * t);

          const target = cursor.active
            ? dockIconSize + (dockIconMax - dockIconSize) * falloff
            : dockIconSize;

          const current = dockIconSizes.current.get(id) ?? dockIconSize;
          const next = current + (target - current) * DOCK_SIZE_LERP;
          dockIconSizes.current.set(id, next);

          if (Math.abs(target - next) > 0.1) {
            settled = false;
          }

          el.style.width = `${next.toFixed(2)}px`;
          el.style.height = `${next.toFixed(2)}px`;
        }

        dockSettling.current = cursor.active || !settled;
      }

      rafId.current = requestAnimationFrame(tick);
    };

    rafId.current = requestAnimationFrame(tick);

    return () => {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
      }

      rafId.current = null;
    };
  }, [dockIconSize, dockIconMax, dockReach]);

  const setDockIconRef = (id: DockAppId) => (el: HTMLDivElement | null) => {
    if (el) {
      dockIconEls.current.set(id, el);
    } else {
      dockIconEls.current.delete(id);
    }
  };

  const dockPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    dockCursor.current.x = e.clientX;

    if (!dockCursor.current.active) {
      dockCursor.current.smooth = e.clientX;
      dockCursor.current.active = true;
    }

    dockSettling.current = true;
  };

  const dockPointerLeave = () => {
    dockCursor.current.active = false;
    dockCursor.current.x = -9999;
    dockSettling.current = true;
  };

  useEffect(() => {
    if (!groupPanelOpen) {
      return noop;
    }

    const tweens: gsap.core.Tween[] = [];

    if (groupBackdropRef.current) {
      tweens.push(
        gsap.fromTo(groupBackdropRef.current, { opacity: 0 }, { duration: 0.22, opacity: 1 }),
      );
    }

    if (groupPanelRef.current) {
      tweens.push(
        gsap.fromTo(
          groupPanelRef.current,
          { filter: "blur(8px)", opacity: 0, scale: 0.86 },
          {
            duration: 0.34,
            ease: "power3.out",
            filter: "blur(0px)",
            opacity: 1,
            scale: 1,
          },
        ),
      );
    }

    return () => {
      for (const tween of tweens) {
        tween.kill();
      }
    };
  }, [groupPanelOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") {
        return;
      }

      if (lightbox !== null && lightbox !== "") {
        setLightbox(null);

        return;
      }

      if (groupPanelOpen) {
        setGroupPanelOpen(false);

        return;
      }

      const top = topWindow(windows);

      if (top) {
        closeWindow(top.uid);

        return;
      }

      if (selectedId !== null && selectedId !== "") {
        setSelectedId(null);
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [lightbox, groupPanelOpen, windows, selectedId, closeWindow]);

  const onTilePointerDown = (e: ReactPointerEvent<HTMLDivElement>, tile: DesktopTile) => {
    const id = tileId(tile);

    if (isMobileRef.current) {
      dragRef.current = {
        ...IDLE_DRAG,
        id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
      };

      return;
    }

    if (e.button !== 0) {
      return;
    }

    if (dragRef.current.id !== null) {
      return;
    }

    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);

    const pos = tilePositions[id];
    setTilePositions((prev) => {
      const current = prev[id];

      if (!current) {
        return prev;
      }

      let top = 10;

      for (const entry of Object.values(prev)) {
        top = Math.max(top, entry.z);
      }

      if (current.z === top) {
        return prev;
      }

      return { ...prev, [id]: { ...current, z: top + 1 } };
    });

    const bounds = tileBounds(el.offsetWidth, el.offsetHeight);
    dragRef.current = {
      el,
      id,
      lastX: pos?.x ?? 0,
      lastY: pos?.y ?? 0,
      maxX: bounds.maxX,
      maxY: bounds.maxY,
      moved: false,
      originX: pos?.x ?? 0,
      originY: pos?.y ?? 0,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
    };
    setSelectedId(id);
  };

  const onTilePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;

    if (drag.id === null || drag.id === "" || drag.pointerId !== e.pointerId) {
      return;
    }

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true;
    }

    if (!drag.moved) {
      return;
    }

    if (isMobileRef.current || !drag.el) {
      return;
    }

    const nx = clamp(drag.originX + dx, TILE_EDGE_MARGIN, drag.maxX);
    const ny = clamp(drag.originY + dy, TILE_EDGE_MARGIN, drag.maxY);
    drag.lastX = nx;
    drag.lastY = ny;
    drag.el.style.translate = `${nx - drag.originX}px ${ny - drag.originY}px`;
  };

  const onTilePointerUp = (e: ReactPointerEvent<HTMLDivElement>, tile: DesktopTile) => {
    const drag = dragRef.current;
    const id = tileId(tile);

    if (drag.id !== id || drag.pointerId !== e.pointerId) {
      return;
    }

    const { moved, lastX, lastY } = drag;
    const el = endTileGesture(drag, e.pointerId);

    if (moved && !isMobileRef.current) {
      setTilePositions((prev) => {
        const current = prev[id];

        if (!current) {
          return prev;
        }

        return { ...prev, [id]: { ...current, x: lastX, y: lastY } };
      });
    }

    if (el) {
      el.style.translate = "";
    }

    if (!moved) {
      openTile(tile);
    }
  };

  const onTilePointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;

    if (drag.id === null || drag.id === "" || drag.pointerId !== e.pointerId) {
      return;
    }

    const el = endTileGesture(drag, e.pointerId);

    if (el) {
      el.style.translate = "";
    }
  };

  const onTileKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>, tile: DesktopTile) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openTile(tile);
    }
  };

  const renderTileInner = (tile: DesktopTile, size: number) => {
    const selected = selectedId === tileId(tile);

    return (
      <>
        {tile.kind === "folder" ? (
          <div
            className={cn(
              "relative",
              selected ? "drop-shadow-[0_0_8px_rgba(255,255,255,0.55)]" : "",
            )}
            style={{ height: size, width: size }}
          >
            <AppGlyph id="folder" />
          </div>
        ) : (
          <div
            className={cn(
              "relative overflow-hidden rounded-[14px] border bg-[rgba(255,255,255,0.04)] transition-[box-shadow,transform] duration-150 ease-out",
              selected
                ? "border-white/70 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.6),0_0_0_2px_rgba(255,255,255,0.15)]"
                : "border-white/15 shadow-[0_12px_24px_-10px_rgba(0,0,0,0.6)]",
            )}
            style={{ height: size, width: size }}
          >
            <img
              src={tile.file.thumb}
              alt={tile.file.name}
              draggable={false}
              className="size-full object-cover"
            />
          </div>
        )}

        <div
          className="mt-2 max-w-[110px] truncate rounded-[5px] px-1.5 py-[1px] text-center text-[11px] leading-tight font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
          style={selected ? { backgroundColor: accent } : undefined}
        >
          {tileName(tile)}
        </div>
      </>
    );
  };

  const registerTileRef = (id: string) => (el: HTMLDivElement | null) => {
    if (el) {
      tileRefs.current.set(id, el);
    } else {
      tileRefs.current.delete(id);
    }
  };

  const renderDesktopTile = (tile: DesktopTile, index: number) => {
    const id = tileId(tile);
    const pos = tilePositions[id];

    return (
      <div
        key={id}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Safari does not focus a <button> on click, which would break click-then-Enter; the tile also hosts block content a button cannot.
        role="button"
        tabIndex={0}
        aria-label={tileName(tile)}
        ref={registerTileRef(id)}
        onPointerDown={(e) => {
          onTilePointerDown(e, tile);
        }}
        onPointerMove={onTilePointerMove}
        onPointerUp={(e) => {
          onTilePointerUp(e, tile);
        }}
        onPointerCancel={onTilePointerCancel}
        onLostPointerCapture={onTilePointerCancel}
        onKeyDown={(e) => {
          onTileKeyDown(e, tile);
        }}
        className={cn(
          "absolute z-[4] flex cursor-grab flex-col items-center outline-none select-none active:cursor-grabbing",
          entranceDone ? "" : "opacity-0",
        )}
        style={{
          touchAction: "none",
          transform: pos ? `translate3d(${pos.x}px, ${pos.y}px, 0)` : "translate3d(0px, 0px, 0)",
          width: tileBoxW,
          zIndex: pos?.z ?? 10 + index,
        }}
      >
        {renderTileInner(tile, iconSize)}
      </div>
    );
  };

  const renderMobileTile = (tile: DesktopTile) => {
    const id = tileId(tile);

    return (
      <div
        key={id}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Safari does not focus a <button> on click, which would break click-then-Enter; the tile also hosts block content a button cannot.
        role="button"
        tabIndex={0}
        aria-label={tileName(tile)}
        ref={registerTileRef(id)}
        onPointerDown={(e) => {
          onTilePointerDown(e, tile);
        }}
        onPointerMove={onTilePointerMove}
        onPointerUp={(e) => {
          onTilePointerUp(e, tile);
        }}
        onPointerCancel={onTilePointerCancel}
        onKeyDown={(e) => {
          onTileKeyDown(e, tile);
        }}
        className={cn(
          "flex flex-col items-center outline-none select-none",
          entranceDone ? "" : "opacity-0",
        )}
        style={{ touchAction: "manipulation" }}
      >
        {renderTileInner(tile, mobileTileSize)}
      </div>
    );
  };

  const desktopDock = (
    <div ref={dockRef} className="absolute inset-x-0 bottom-5 z-30 flex justify-center opacity-0">
      <div
        onPointerMove={dockPointerMove}
        onPointerLeave={dockPointerLeave}
        className="flex items-end gap-1.5 rounded-[26px] border border-white/25 bg-white/[0.14] px-3 pt-3 pb-3 backdrop-blur-2xl backdrop-saturate-150"
        style={{ boxShadow: DOCK_SHADOW, height: dockIconSize + 24 }}
      >
        {DOCK_APPS.map((app) => (
          <Fragment key={app.id}>
            {app.id === "trash" && (
              <span className="mx-0.5 my-2 w-px self-stretch bg-white/[0.22]" aria-hidden="true" />
            )}
            <div className="group relative flex items-end">
              <span
                className="pointer-events-none absolute -top-[44px] left-1/2 -translate-x-1/2 translate-y-1 rounded-[6px] border border-white/20 bg-black/75 px-2.5 py-[5px] text-[12px] font-medium whitespace-nowrap text-white opacity-0 backdrop-blur-md transition-all duration-150 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100"
                style={{ boxShadow: "0 8px 18px -6px rgba(0,0,0,0.6)" }}
              >
                {app.name}
                <span
                  className="absolute top-full left-1/2 size-0 -translate-x-1/2"
                  style={{
                    borderLeft: "5px solid transparent",
                    borderRight: "5px solid transparent",
                    borderTop: "5px solid rgba(0,0,0,0.75)",
                  }}
                />
              </span>
              <button
                type="button"
                aria-label={app.name}
                onClick={() => {
                  handleDockApp(app.id);
                }}
                className="block"
              >
                <div
                  ref={setDockIconRef(app.id)}
                  className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)]"
                  style={{ height: dockIconSize, width: dockIconSize }}
                >
                  <AppGlyph id={app.id} />
                </div>
              </button>
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );

  const mobileDock = (
    <div ref={dockRef} className="absolute inset-x-0 bottom-4 z-30 px-4 opacity-0">
      <div
        className="flex w-full items-end justify-evenly rounded-[26px] border border-white/25 bg-white/[0.14] px-3 pt-3 pb-3 backdrop-blur-2xl backdrop-saturate-150"
        style={{ boxShadow: DOCK_SHADOW }}
      >
        {MOBILE_PRIMARY.map((id) => {
          const app = DOCK_APPS.find((entry) => entry.id === id);

          return (
            <button
              key={id}
              type="button"
              aria-label={app?.name ?? id}
              onClick={() => {
                handleDockApp(id);
              }}
              className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)]"
              style={{ height: MOBILE_ICON_BASE, width: MOBILE_ICON_BASE }}
            >
              <AppGlyph id={id} />
            </button>
          );
        })}
        <button
          type="button"
          aria-label="More apps"
          onClick={() => {
            setGroupPanelOpen(true);
          }}
          className={cn(
            "rounded-[14px] border border-white/30 bg-white/15 p-[6px] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_10px_rgba(0,0,0,0.35)] backdrop-blur-md",
            groupPanelOpen ? "ring-2 ring-white/40" : "",
          )}
          style={{ height: MOBILE_ICON_BASE, width: MOBILE_ICON_BASE }}
        >
          <div className="grid h-full grid-cols-3 grid-rows-3 gap-[3px]">
            {GROUP_APPS.map((id) => (
              <span key={id} className="size-full overflow-hidden rounded-[3px]">
                <AppGlyph id={id} />
              </span>
            ))}
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <main
      data-slot="desktop-os"
      className={cn("relative isolate h-full w-full overflow-hidden bg-[#1a1612]", className)}
      style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif", ...style }}
      {...props}
      ref={sectionRef}
    >
      <style>{SCOPED_CSS}</style>

      <div ref={wallpaperWrapRef} className="absolute inset-0 z-0">
        <div className="absolute inset-0" style={{ background: wallpaper }} />
      </div>

      <div className="pointer-events-none absolute inset-0 z-[1]" style={{ background: veil }} />

      <div
        role="presentation"
        className="absolute inset-0 z-[3]"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedId(null);
          }
        }}
      />

      {mounted && (
        <>
          {isMobile ? (
            <div className="dos-scroll dos-scroll-dark absolute inset-x-0 top-[64px] bottom-[120px] z-[4] grid grid-cols-3 content-start gap-x-2 gap-y-4 overflow-y-auto px-4 pt-2 pb-4">
              {TILES.map((tile) => renderMobileTile(tile))}
            </div>
          ) : (
            TILES.map((tile, i) => renderDesktopTile(tile, i))
          )}

          <div ref={menuBarRef} className="absolute inset-x-0 top-0 z-[5] opacity-0">
            {isMobile ? (
              <div className="flex h-12 items-center justify-between px-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
                <div className="flex items-center gap-1.5">
                  <span className="text-[14px] font-semibold tracking-tight">{time}</span>
                  <BellSlashGlyph />
                </div>
                <div className="flex items-center gap-1">
                  <SignalBarsGlyph />
                  <WifiGlyph />
                  <IOSBatteryGlyph />
                </div>
              </div>
            ) : (
              <div className="flex h-7 items-center justify-between bg-black/15 px-4 backdrop-blur-md">
                <div className="flex items-center gap-4 text-[11px] text-white/80">
                  <span className="size-3 rounded-[2px] bg-white" aria-hidden="true" />
                  <span className="font-bold">{appName}</span>
                  <span className="text-white/70">File</span>
                  <span className="text-white/70">Edit</span>
                  <span className="text-white/70">View</span>
                  <span className="text-white/70">Window</span>
                  <span className="text-white/70">Help</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-white/80">
                  <span className="text-white">
                    <MacBatteryGlyph />
                  </span>
                  <span>100%</span>
                  <span>{clockLabel}</span>
                </div>
              </div>
            )}
          </div>

          {!isMobile && !entranceDone && (
            <div
              ref={featuredThumbRef}
              className="absolute top-1/2 left-1/2 z-40 size-[180px] overflow-hidden rounded-[28px] border border-white/15 opacity-0"
              style={{
                boxShadow: "0 40px 90px -12px rgba(0,0,0,0.7), 0 0 0 4px rgba(255,255,255,0.06)",
              }}
            >
              <img
                ref={featuredImgRef}
                src={HERO_FILE.thumb}
                alt=""
                draggable={false}
                className="size-full object-cover"
              />
            </div>
          )}

          {isMobile ? mobileDock : desktopDock}

          {groupPanelOpen && (
            <div
              ref={groupBackdropRef}
              role="presentation"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                  setGroupPanelOpen(false);
                }
              }}
              className="absolute inset-0 z-[45] flex items-center justify-center bg-black/35 p-6 backdrop-blur-md"
            >
              <div
                ref={groupPanelRef}
                className="w-full max-w-[360px] rounded-[28px] border border-white/[0.22] bg-white/[0.13] p-6 backdrop-blur-2xl backdrop-saturate-150"
                style={{ boxShadow: DOCK_SHADOW }}
              >
                <p className="text-[12px] font-semibold tracking-[0.18em] text-white/75 uppercase">
                  More
                </p>
                <div className="mt-4 grid grid-cols-3 gap-x-2 gap-y-5">
                  {GROUP_APPS.map((id) => {
                    const app = DOCK_APPS.find((entry) => entry.id === id);

                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          handleDockApp(id);
                          setGroupPanelOpen(false);
                        }}
                        className="flex flex-col items-center gap-2"
                      >
                        <span
                          className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)]"
                          style={{ height: 58, width: 58 }}
                        >
                          <AppGlyph id={id} />
                        </span>
                        <span className="text-[11.5px] font-medium text-white/85">
                          {app?.name ?? id}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 z-[50]">
            {windows.map((win) => (
              <WindowView
                key={win.uid}
                win={win}
                ctx={ctx}
                sectionRef={sectionRef}
                onClose={closeWindow}
                onFocus={focusWindow}
                onMove={moveWindow}
              />
            ))}
          </div>

          {lightbox !== null && lightbox !== "" && (
            <PhotoLightbox
              src={lightbox}
              onClose={() => {
                setLightbox(null);
              }}
            />
          )}
        </>
      )}
    </main>
  );
};
