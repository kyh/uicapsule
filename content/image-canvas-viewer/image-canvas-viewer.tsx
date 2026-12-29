"use client";

import type { ComponentProps } from "react";
import { cn } from "cn";

import { CanvasSurface } from "./canvas-surface";
import { ImageCanvasToolbar } from "./canvas-toolbar";
import type { WheelAction } from "./use-canvas-gestures";
import { useCanvasViewer } from "./use-canvas-viewer";
import type { CanvasStop, CanvasView } from "./use-canvas-viewer";
import { ViewerContext } from "./viewer-context";
import type { CanvasPattern } from "./viewer-context";

const NO_STOPS: readonly CanvasStop[] = [];

export interface ImageCanvasViewerProps {
  alt: string;
  /** Width over height, to hold the right space until the image has loaded. */
  aspect?: number;
  /** Tours `stops` until someone touches the canvas. */
  autoPlay?: boolean;
  backgroundColor?: string;
  /** Share of the viewport the fitted image fills. */
  fitRatio?: number;
  /** Seconds a flung image keeps gliding; 0 stops it dead. */
  glide?: number;
  /** Listen for shortcuts on the whole page, not only while the viewer has focus. */
  globalKeys?: boolean;
  /** Seconds without input before autoplay picks up again. */
  idleDelay?: number;
  /** Width of the image at 100%, in px. */
  imageWidth?: number;
  maxZoom?: number;
  minZoom?: number;
  /** Called once the image comes to rest. */
  onViewChange?: (view: CanvasView) => void;
  pattern?: CanvasPattern;
  patternColor?: string;
  patternGap?: number;
  /** Corner radius at 100%, in px. */
  radius?: number;
  src: string;
  stops?: readonly CanvasStop[];
  /** What a plain wheel does. Pinch and Ctrl or Command with the wheel always zoom. */
  wheelAction?: WheelAction;
  wheelSensitivity?: number;
  /** How much one press of zoom in or out multiplies the zoom by. */
  zoomStep?: number;
}

type ImageCanvasViewerRootProps = ImageCanvasViewerProps &
  Omit<ComponentProps<"div">, keyof ImageCanvasViewerProps>;

export const ImageCanvasViewer = ({
  alt,
  aspect = 1.5,
  autoPlay = false,
  backgroundColor = "#f8fafc",
  children,
  className,
  fitRatio = 0.8,
  glide = 0.32,
  globalKeys = false,
  idleDelay = 5,
  imageWidth = 960,
  maxZoom = 8,
  minZoom = 0.1,
  onViewChange,
  pattern = "dots",
  patternColor = "#cbd5e1",
  patternGap = 24,
  radius = 16,
  src,
  stops = NO_STOPS,
  style,
  wheelAction = "zoom",
  wheelSensitivity = 1,
  zoomStep = 1.5,
  ...props
}: ImageCanvasViewerRootProps) => {
  const viewer = useCanvasViewer({
    aspect,
    autoPlay,
    fitRatio,
    glide,
    globalKeys,
    idleDelay,
    imageWidth,
    maxZoom,
    minZoom,
    onViewChange,
    stops,
    wheelAction,
    wheelSensitivity,
    zoomStep,
  });

  return (
    <ViewerContext value={viewer.controls}>
      <div
        data-slot="image-canvas-viewer"
        className={cn("relative isolate size-full min-h-60 overflow-hidden", className)}
        {...props}
        style={{ backgroundColor, ...style }}
        {...viewer.rootHandlers}
      >
        <CanvasSurface
          alt={alt}
          dragging={viewer.dragging}
          geometry={viewer.geometry}
          pattern={pattern}
          patternColor={patternColor}
          patternGap={patternGap}
          radius={radius}
          ref={viewer.surface}
          src={src}
          surfaceProps={viewer.surfaceProps}
          values={viewer.values}
          onAspect={viewer.handleAspect}
        />
        {children ?? <ImageCanvasToolbar />}
        <output className="sr-only">{viewer.announcement}</output>
      </div>
    </ViewerContext>
  );
};
