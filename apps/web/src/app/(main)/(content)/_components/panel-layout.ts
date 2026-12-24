"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { z } from "zod";

import {
  clampPanel,
  DEFAULT_LAYOUT,
  PANEL_BOUNDS,
  PANEL_IDS,
  panelsSlide,
  reducePanels,
} from "./panel-layout-state.ts";
import type { PanelAction, PanelId, PanelLayout, PanelState } from "./panel-layout-state.ts";

const STORAGE_KEY = "uicapsule:workspace-layout:v3";

const panelStateSchema = z.object({ open: z.boolean(), size: z.number() });

const layoutSchema = z.object({
  code: panelStateSchema,
  info: panelStateSchema,
  props: panelStateSchema,
});

const readLayout = () => {
  try {
    const parsed = layoutSchema.safeParse(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"));

    if (!parsed.success) {
      return null;
    }

    const layout = { ...parsed.data };

    for (const id of PANEL_IDS) {
      layout[id] = { ...layout[id], size: clampPanel(id, layout[id].size) };
    }

    return layout;
  } catch {
    return null;
  }
};

const writeLayout = (layout: PanelLayout) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));

    return true;
  } catch {
    return false;
  }
};

const panelCssValue = ({ open, size }: PanelState) => (open ? `${size}px` : "0px");

/**
 * Inline script that applies the stored panel sizes before first paint, so a reload never
 * flashes the default layout. Mirrors `readLayout` + `panelCssValue`.
 */
export const panelLayoutScript = (elementId: string) => {
  const config = JSON.stringify({
    bounds: PANEL_BOUNDS,
    id: elementId,
    key: STORAGE_KEY,
  }).replaceAll("<", String.raw`<`);

  return `(function(){try{var c=${config};var e=document.getElementById(c.id);var s=JSON.parse(localStorage.getItem(c.key)||"null");if(!e||!s)return;for(var k in c.bounds){var b=c.bounds[k];var p=s[k];if(!p||typeof p.size!=="number")continue;var z=Math.round(Math.min(b.max,Math.max(b.min,p.size)));e.style.setProperty(b.sizeVar,z+"px");e.style.setProperty(b.cssVar,(p.open===false?0:z)+"px");}}catch(_){}})();`;
};

const listeners = new Set<() => void>();
let current: PanelLayout | null = null;

const getSnapshot = () => {
  current ??= readLayout() ?? DEFAULT_LAYOUT;

  return current;
};

const getServerSnapshot = () => DEFAULT_LAYOUT;

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => listeners.delete(listener);
};

const subscribeNever = () => () => null;
const isClient = () => true;
const isServer = () => false;

/** Changes the one layout every workspace shares. */
export const dispatchPanel = (action: PanelAction) => {
  const previous = getSnapshot();
  const next = reducePanels(previous, action);

  if (next === previous) {
    return;
  }

  current = next;
  writeLayout(next);

  for (const listener of listeners) {
    listener();
  }
};

/**
 * Hands a panel whose drag wrote its size to `slot` back to the layout's CSS variables, laid out
 * where the drag left it. Closing it next then slides from there, not from its last saved size.
 */
export const releasePanel = (
  id: PanelId,
  { root, slot, size }: { root: HTMLElement; slot: HTMLElement; size: number },
) => {
  root.toggleAttribute("data-sliding", false);
  root.style.setProperty(PANEL_BOUNDS[id].cssVar, `${size}px`);
  delete slot.dataset.resizing;
  slot.style.removeProperty(PANEL_BOUNDS[id].dimension);
  slot.getBoundingClientRect();
};

/**
 * The workspace's panel sizes and open state, shared by every workspace and kept in
 * `localStorage`. `ref` goes on the element whose CSS variables lay the panels out; it carries
 * `data-sliding` while the last change opened or closed a panel, which is the only kind of change
 * that animates.
 */
export const usePanelLayout = () => {
  const ref = useRef<HTMLDivElement>(null);
  const applied = useRef<PanelLayout | null>(null);
  const layout = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(subscribeNever, isClient, isServer);

  useLayoutEffect(() => {
    const element = ref.current;

    if (!element || !hydrated) {
      return;
    }

    element.toggleAttribute(
      "data-sliding",
      applied.current !== null && panelsSlide(applied.current, layout),
    );
    applied.current = layout;

    for (const id of PANEL_IDS) {
      element.style.setProperty(PANEL_BOUNDS[id].sizeVar, `${layout[id].size}px`);
      element.style.setProperty(PANEL_BOUNDS[id].cssVar, panelCssValue(layout[id]));
    }
  }, [hydrated, layout]);

  return { layout, ref };
};
