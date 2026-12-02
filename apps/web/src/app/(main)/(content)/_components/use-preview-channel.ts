"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { noop } from "@tanstack/react-query";

import type { ControlValue, PreviewControls } from "#/lib/preview-controls.ts";
import { parseFrameMessage } from "#/lib/preview-protocol.ts";
import type { ParentMessage } from "#/lib/preview-protocol.ts";
import { siteConfig } from "#/lib/site-config.ts";

interface FrameSession {
  readonly controls: PreviewControls | null;
  readonly frame: HTMLIFrameElement;
}

interface PreviewChannelOptions {
  component: { name: string; slug: string };
  inspect: boolean;
  values: Readonly<Record<string, ControlValue>>;
  onControlsChange: (controls: PreviewControls | null) => void;
  onInspectClose: () => void;
  onInspectCopied: (ok: boolean) => void;
  onInspectFailed: () => void;
}

const send = (frame: HTMLIFrameElement, message: ParentMessage) => {
  frame.contentWindow?.postMessage(message, "*");
};

/**
 * The site's half of the preview protocol for one local preview frame (null for none). Every
 * `uicapsule:ready` opens a session that receives the current inspect state and prop
 * values, so a reload or HMR re-run keeps them; later changes are posted as they happen, props
 * at most once per animation frame. `onControlsChange` hears each session's controls, null when
 * the preview declares none; `onInspectCopied` hears whether the frame's inspect bar copied
 * its prompt, `onInspectClose` that it was closed from inside the frame, and `onInspectFailed`
 * that the frame could not load it.
 */
export const usePreviewChannel = (
  frame: HTMLIFrameElement | null,
  {
    component,
    inspect,
    values,
    onControlsChange,
    onInspectClose,
    onInspectCopied,
    onInspectFailed,
  }: PreviewChannelOptions,
) => {
  const { name, slug } = component;
  const [session, setSession] = useState<FrameSession | null>(null);
  const ready = session?.frame === frame ? session : null;
  const reportControls = useEffectEvent(onControlsChange);
  const reportCopied = useEffectEvent(onInspectCopied);
  const reportFailed = useEffectEvent(onInspectFailed);
  const reportClose = useEffectEvent(onInspectClose);

  useEffect(() => {
    const target = frame?.contentWindow;

    if (!frame || !target) {
      return noop;
    }

    const onMessage = (event: MessageEvent) => {
      if (event.source !== target) {
        return;
      }

      const message = parseFrameMessage(event);

      if (message?.type === "uicapsule:ready") {
        setSession({ controls: message.controls, frame });
      }

      if (message?.type === "uicapsule:inspect-copied") {
        reportCopied(message.ok);
      }

      if (message?.type === "uicapsule:inspect-close") {
        reportClose();
      }

      if (message?.type === "uicapsule:inspect-failed") {
        reportFailed();
      }
    };

    window.addEventListener("message", onMessage);

    return () => {
      window.removeEventListener("message", onMessage);
    };
  }, [frame]);

  useEffect(() => {
    if (ready) {
      reportControls(ready.controls);
    }
  }, [ready]);

  useEffect(() => {
    if (ready) {
      send(ready.frame, {
        enabled: inspect,
        name,
        siteUrl: siteConfig.url,
        slug,
        type: "uicapsule:inspect",
      });
    }
  }, [ready, inspect, name, slug]);

  useEffect(() => {
    if (!ready?.controls) {
      return noop;
    }

    const { frame: target } = ready;

    const pending = requestAnimationFrame(() => {
      send(target, { type: "uicapsule:props", values });
    });

    return () => {
      cancelAnimationFrame(pending);
    };
  }, [ready, values]);
};
