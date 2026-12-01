"use client";

import { memo, useEffect, useEffectEvent, useState } from "react";
import { noop } from "@tanstack/react-query";
import { toast } from "@repo/ui/components/toast";

import { mcpInspectPrompt } from "@/lib/agent/mcp-install-prompt";
import type { ContentComponentSummary } from "@/lib/content/content-schema";
import type { ControlValue, PreviewControls } from "@/lib/preview-controls";
import { previewFrameSrc } from "@/lib/preview-protocol";
import type { InspectPick } from "@/lib/preview-protocol";

import { MediaReveal } from "@/components/media-reveal";
import { Resizable } from "./resizable";
import { usePreviewChannel } from "./use-preview-channel";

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

  const copyPrompt = async (pick: InspectPick) => {
    try {
      await navigator.clipboard.writeText(
        mcpInspectPrompt({ name: component.name, pick, slug: component.slug }),
      );
      toast.success("Copied prompt", { description: "Paste it into your agent." });
    } catch {
      toast.error("Failed to copy prompt to clipboard.");
    }
  };

  usePreviewChannel(component.type === "local" ? frame : null, {
    inspect,
    onControlsChange,
    onInspectClose: onInspectEnd,
    onInspectPick: (pick) => {
      void copyPrompt(pick);
    },
    values,
  });

  useEffect(() => {
    if (!inspect || !frame) {
      return noop;
    }

    frame.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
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
    <div className="relative flex h-full min-h-0 justify-center p-3 md:px-6">
      <Resizable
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
