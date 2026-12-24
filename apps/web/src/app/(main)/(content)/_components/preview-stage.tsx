"use client";

import { memo, useEffect, useEffectEvent, useState } from "react";
import { noop } from "#/lib/noop.ts";
import { toast } from "@repo/ui/components/toast";

import type { ContentComponentSummary } from "#/lib/content/content-schema.ts";
import type { ControlValue, PreviewControls } from "#/lib/preview-controls.ts";
import { previewFrameSrc } from "#/lib/preview-protocol.ts";

import { MediaReveal } from "#/components/media-reveal.tsx";
import { Resizable } from "./resizable.tsx";
import { usePreviewChannel } from "./use-preview-channel.ts";

const TEXT_ENTRY =
  'textarea, select, input:not([type="range"], [type="checkbox"], [type="radio"], [type="color"], [type="button"], [type="submit"], [type="reset"])';

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.closest(TEXT_ENTRY) !== null);

const NO_VALUES: Readonly<Record<string, ControlValue>> = {};

export const PREVIEW_WIDTH = { full: 4000, md: 720, sm: 375 } as const;

interface PreviewStageProps {
  component: ContentComponentSummary;
  inspect: boolean;
  onInspectEnd: () => void;
  width: number;
  onWidthChange: (width: number) => void;
  values?: Readonly<Record<string, ControlValue>>;
  onControlsChange?: (controls: PreviewControls | null) => void;
}

const PreviewStageBase = ({
  component,
  inspect,
  onInspectEnd,
  width,
  onWidthChange,
  values = NO_VALUES,
  onControlsChange = noop,
}: PreviewStageProps) => {
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const endInspect = useEffectEvent(onInspectEnd);

  usePreviewChannel(component.type === "local" ? frame : null, {
    component,
    inspect,
    onControlsChange,
    onInspectClose: onInspectEnd,
    onInspectCopied: (ok) => {
      if (ok) {
        toast.success("Copied prompt", { description: "Paste it into your agent." });
      } else {
        toast.error("Failed to copy prompt to clipboard.");
      }
    },
    onInspectFailed: () => {
      toast.error("Couldn't load the inspector", { description: "Reload the page and try again." });
      onInspectEnd();
    },
    values,
  });

  useEffect(() => {
    if (!inspect || !frame) {
      return noop;
    }

    frame.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !isEditable(event.target)) {
        endInspect();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [inspect, frame]);

  const src = component.type === "remote" ? component.iframeUrl : previewFrameSrc(component.slug);

  return (
    <div className="relative flex h-full min-h-0 justify-center px-3 pb-3 md:px-6">
      <Resizable
        subject={component.slug}
        className="h-full"
        width={width}
        minWidth={PREVIEW_WIDTH.sm}
        maxWidth={PREVIEW_WIDTH.full}
        onWidthChange={onWidthChange}
      >
        <div className="bg-background h-full w-full overflow-hidden rounded-lg border">
          <MediaReveal
            key={component.slug}
            className="h-full w-full"
            frameRef={setFrame}
            iframe={{ src, title: component.name, type: component.type }}
          />
        </div>
      </Resizable>
    </div>
  );
};

export const PreviewStage = memo(PreviewStageBase);
