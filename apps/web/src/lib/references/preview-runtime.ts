import { createElement, useSyncExternalStore } from "react";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import * as z from "zod/mini";

import { parseParentMessage } from "../preview-protocol.ts";
import type { FrameMessage } from "../preview-protocol.ts";
import {
  defaultControlValues,
  mergeControlValues,
  previewControlsSchema,
} from "../preview-controls.ts";
import type { ControlValue, PreviewControls } from "../preview-controls.ts";

type ControlProps = Readonly<Record<string, ControlValue>>;

/** What a generated entry hands over: the namespace of one `references/<slug>/preview.tsx`. */
interface PreviewModule {
  readonly controls?: unknown;
  readonly default: ComponentType<ControlProps>;
}

const post = (message: FrameMessage) => {
  window.parent.postMessage(message, "*");
};

const startInspector = async (component: { name: string; siteUrl: string; slug: string }) => {
  try {
    const { mountInspector } = await import("./preview-inspector.tsx");

    return mountInspector({
      name: component.name,
      onClose: () => {
        post({ type: "uicapsule:inspect-close" });
      },
      onCopied: (ok) => {
        post({ ok, type: "uicapsule:inspect-copied" });
      },
      siteUrl: component.siteUrl,
      slug: component.slug,
    });
  } catch {
    return null;
  }
};

const stopInspector = async (running: Promise<(() => void) | null> | null) => {
  const stop = await running;

  stop?.();
};

const createValueStore = (initial: ControlProps) => {
  let current = initial;
  const listeners = new Set<() => void>();

  return {
    read: () => current,
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    write: (next: ControlProps) => {
      current = next;

      for (const listener of listeners) {
        listener();
      }
    },
  };
};

interface PreviewHostProps {
  preview: ComponentType<ControlProps>;
  store: ReturnType<typeof createValueStore>;
}

const PreviewHost = ({ preview, store }: PreviewHostProps) =>
  createElement(preview, useSyncExternalStore(store.subscribe, store.read));

const parseControls = (previewModule: PreviewModule) => {
  if (previewModule.controls === undefined) {
    return null;
  }

  const parsed = previewControlsSchema.safeParse(previewModule.controls);

  if (!parsed.success) {
    throw new Error(`Invalid preview controls export:\n${z.prettifyError(parsed.error)}`);
  }

  return parsed.data;
};

interface PreviewSession {
  controls: PreviewControls | null;
  readonly store: ReturnType<typeof createValueStore>;
}

let session: PreviewSession | null = null;

/**
 * Boots a component preview inside its sandboxed frame. Called by each generated bundle with
 * the preview module's namespace; a `controls` export makes `Preview` receive their values.
 *
 * @public
 */
export const startPreview = (previewModule: PreviewModule) => {
  const controls = parseControls(previewModule);

  const current: PreviewSession = {
    controls,
    store: createValueStore(controls ? defaultControlValues(controls) : {}),
  };

  let inspector: Promise<(() => void) | null> | null = null;

  const reportFailure = async (started: Promise<(() => void) | null>) => {
    if ((await started) === null && inspector === started) {
      inspector = null;
      post({ type: "uicapsule:inspect-failed" });
    }
  };

  session = current;

  window.addEventListener("message", (event) => {
    if (event.source !== window.parent) {
      return;
    }

    const message = parseParentMessage(event);

    if (message?.type === "uicapsule:inspect" && message.enabled !== (inspector !== null)) {
      const running = inspector;

      inspector = message.enabled ? startInspector(message) : null;
      void stopInspector(running);

      if (inspector) {
        void reportFailure(inspector);
      }
    }

    if (message?.type === "uicapsule:props" && current.controls) {
      current.store.write(
        mergeControlValues(current.controls, current.store.read(), message.values),
      );
    }
  });

  const container = document.querySelector("#root");

  if (container) {
    createRoot(container).render(
      createElement(
        MotionConfig,
        { reducedMotion: "user" },
        createElement(PreviewHost, { preview: previewModule.default, store: current.store }),
      ),
    );
  }

  post({ controls, type: "uicapsule:ready" });
};

const replaceControls = (previewModule: PreviewModule) => {
  const next = parseControls(previewModule);

  if (!session || JSON.stringify(next) === JSON.stringify(session.controls)) {
    return;
  }

  const { store } = session;

  session.controls = next;
  store.write(next ? mergeControlValues(next, defaultControlValues(next), store.read()) : {});

  post({ controls: next, type: "uicapsule:ready" });
};

declare global {
  interface Window {
    __getReactRefreshIgnoredExports?: (module: { id: string }) => readonly string[];
  }
}

/**
 * Dev only, called from the HMR footer the preview dev server appends to `preview.tsx` (`id`
 * is its file path). Keeps `controls` out of React Refresh's boundary check, so an edit
 * hot-swaps `Preview` instead of reloading the frame, and returns the module's accept callback,
 * which applies a changed `controls` export with the current values carried over.
 *
 * @public
 */
export const hotPreviewModule = (id: string) => {
  window.__getReactRefreshIgnoredExports = (module) => (module.id === id ? ["controls"] : []);

  return (next: PreviewModule | undefined) => {
    if (next) {
      replaceControls(next);
    }
  };
};
