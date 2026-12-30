"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import type { ComponentProps, DragEvent, ReactNode } from "react";
import { ArrowUpFromLine, Check, X } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { cn } from "cn";

import { buildStagesInSteps, clamp01, hexToRgb, mix, rgbString } from "./dither-render";
import { createScene, DANGER, LEAVE_MS, paletteFor, SUCCESS } from "./dither-scene";
import type { Palette, SceneConfig, SceneState } from "./dither-scene";
import { useDitherCanvas } from "./use-dither-canvas";

/** A picture being uploaded. `src` is an object URL or a same-origin address. */
export interface DitherUploadFile {
  dimensions?: string;
  name: string;
  size: number;
  src: string;
}

/** Controlled props: the parent owns the upload, the zone owns the picture's motion. */
export interface DitherUploadProps {
  accept?: string;
  className?: string;
  coarseCell?: number;
  disabled?: boolean;
  error?: string;
  file?: DitherUploadFile | null;
  hint?: ReactNode;
  ink?: string;
  maxSize?: number;
  onFiles?: (files: File[]) => void;
  onReject?: (files: File[]) => void;
  onRemove?: () => void;
  onRetry?: () => void;
  paper?: string;
  progress?: number;
  rate?: number;
  spotlightRadius?: number;
}

const noop = () => null;
const EASE = "ease-[cubic-bezier(0.23,1,0.32,1)]";
const NBSP = " ";

const formatBytes = (bytes: number) =>
  bytes < 1e6
    ? `${String(Math.max(1, Math.round(bytes / 1e3)))}${NBSP}KB`
    : `${(bytes / 1e6).toFixed(1)}${NBSP}MB`;

const matchesRule = (file: File, rule: string) => {
  if (rule.startsWith(".")) {
    return file.name.toLowerCase().endsWith(rule);
  }

  if (rule.endsWith("/*")) {
    return file.type.toLowerCase().startsWith(rule.slice(0, -1));
  }

  return file.type.toLowerCase() === rule;
};

const matchesAccept = (file: File, accept: string) => {
  const rules = accept
    .split(",")
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);

  return rules.length === 0 || rules.some((rule) => matchesRule(file, rule));
};

interface ZoneState {
  leavingFile: DitherUploadFile | null;
  over: boolean;
  refused: string;
  unreadableSrc: string;
}

type ZoneAction =
  | { type: "accepted" }
  | { type: "dragEnded" }
  | { type: "dragOver" }
  | { file: DitherUploadFile; type: "leave" }
  | { type: "left" }
  | { reason: string; type: "refused" }
  | { src: string; type: "unreadable" };

const initialZone: ZoneState = { leavingFile: null, over: false, refused: "", unreadableSrc: "" };

const zoneReducer = (state: ZoneState, action: ZoneAction) => {
  switch (action.type) {
    case "dragOver": {
      return state.over ? state : { ...state, over: true };
    }

    case "dragEnded": {
      return state.over ? { ...state, over: false } : state;
    }

    case "accepted": {
      return { ...state, over: false, refused: "" };
    }

    case "refused": {
      return { ...state, over: false, refused: action.reason };
    }

    case "leave": {
      return { ...state, leavingFile: action.file, over: false };
    }

    case "left": {
      return { ...state, leavingFile: null };
    }

    case "unreadable": {
      return { ...state, unreadableSrc: action.src };
    }

    default: {
      return state;
    }
  }
};

type Phase = "done" | "empty" | "error" | "leaving" | "uploading";

const phaseOf = (
  shown: DitherUploadFile | null,
  leaving: boolean,
  error: string,
  progress: number,
) => {
  let phase: Phase = "uploading";

  if (!shown) {
    phase = "empty";
  } else if (leaving) {
    phase = "leaving";
  } else if (error !== "") {
    phase = "error";
  } else if (progress >= 1) {
    phase = "done";
  }

  return phase;
};

const announce = (phase: Phase, name: string, refused: string, error: string) => {
  if (phase === "error") {
    return error;
  }

  if (phase === "done") {
    return `${name} uploaded`;
  }

  if (phase === "uploading") {
    return `Uploading ${name}`;
  }

  return refused;
};

const DropPrompt = ({
  hint,
  over,
  palette,
  refused,
  visible,
}: {
  hint: ReactNode;
  over: boolean;
  palette: Palette;
  refused: string;
  visible: boolean;
}) => {
  const zoneColor = rgbString(mix(palette.paper, palette.ink, 0.05));
  const muted = rgbString(mix(palette.ink, palette.paper, 0.45));

  return (
    <div
      aria-hidden={!visible || undefined}
      className={cn(
        "pointer-events-none absolute inset-0 flex flex-col items-center justify-center transition-[opacity,filter,transform]",
        EASE,
        visible ? "duration-300" : "scale-[0.96] opacity-0 blur-[4px] duration-200",
      )}
    >
      <span
        className={cn(
          "mb-3.5 grid size-12 place-items-center rounded-[12px] shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_2px_6px_-2px_rgb(0_0_0/0.18)] transition-transform duration-300",
          EASE,
          over ? "-translate-y-1" : "",
        )}
        style={{ backgroundColor: rgbString(palette.paper) }}
      >
        <ArrowUpFromLine aria-hidden size={20} strokeWidth={1.8} />
      </span>
      <span
        className="rounded-[4px] px-1.5 text-[15px] font-semibold tracking-tight"
        style={{ backgroundColor: zoneColor }}
      >
        {over ? "Release to upload" : "Drop an image to upload"}
      </span>
      <span
        className="mt-1.5 rounded-[4px] px-1.5 text-[13px]"
        style={{ backgroundColor: zoneColor, color: refused === "" ? muted : DANGER }}
      >
        {refused === "" ? hint : refused}
      </span>
    </div>
  );
};

const StatusLine = ({
  error,
  muted,
  onRetry,
  phase,
  progress,
  shown,
}: {
  error: string;
  muted: string;
  onRetry?: () => void;
  phase: Phase;
  progress: number;
  shown: DitherUploadFile | null;
}) => {
  if (!shown) {
    return null;
  }

  if (phase === "error") {
    return (
      <span className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="min-w-0 truncate" style={{ color: DANGER }}>
          {error}
        </span>
        {onRetry ? (
          <button
            className="relative shrink-0 cursor-pointer font-medium underline underline-offset-2 outline-none after:absolute after:-inset-x-1 after:-inset-y-2 focus-visible:outline-2"
            data-action="retry"
            onClick={onRetry}
            type="button"
          >
            Retry
          </button>
        ) : null}
      </span>
    );
  }

  if (phase === "done") {
    return (
      <span
        className="inline-flex items-center gap-1.5 tabular-nums motion-safe:animate-[dither-upload-rise_320ms_cubic-bezier(0.23,1,0.32,1)_80ms_both]"
        style={{ color: SUCCESS }}
      >
        <Check
          aria-hidden
          className="[&_path]:[stroke-dasharray:1] motion-safe:[&_path]:animate-[dither-upload-draw_340ms_cubic-bezier(0.23,1,0.32,1)_160ms_both]"
          pathLength={1}
          size={15}
          strokeWidth={2.4}
        />
        Uploaded · {formatBytes(shown.size)}
        {shown.dimensions === undefined ? "" : ` · ${shown.dimensions}`}
      </span>
    );
  }

  return (
    <span className="tabular-nums" style={{ color: muted }}>
      {formatBytes(progress * shown.size)} of {formatBytes(shown.size)}
    </span>
  );
};

const UploadDetails = ({
  error,
  onLeave,
  onRetry,
  palette,
  phase,
  progress,
  rate,
  removable,
  shown,
}: {
  error: string;
  onLeave: () => void;
  onRetry?: () => void;
  palette: Palette;
  phase: Phase;
  progress: number;
  rate: number;
  removable: boolean;
  shown: DitherUploadFile | null;
}) => {
  const muted = rgbString(mix(palette.ink, palette.paper, 0.45));
  const fill = rgbString(mix(palette.paper, palette.ink, 0.08));
  const settled = phase === "done" || phase === "error";
  const showRate = phase === "uploading" && rate > 0 && shown !== null;

  const secondsLeft = shown
    ? Math.max(1, Math.ceil(((1 - progress) * shown.size) / Math.max(rate, 1)))
    : 0;

  const name = shown?.name ?? "file";

  return (
    <div className="px-1 pt-3.5 pb-1">
      <div className="flex h-[22px] items-center justify-between gap-3">
        <div className="min-w-0 truncate font-mono text-[13.5px] font-medium">{shown?.name}</div>
        {showRate ? (
          <span
            className="ms-auto shrink-0 text-[12.5px] whitespace-nowrap tabular-nums"
            style={{ color: muted }}
          >
            {formatBytes(rate)}/s · {String(secondsLeft)}
            {NBSP}s left
          </span>
        ) : null}
        {removable ? (
          <button
            aria-label={settled ? `Remove ${name}` : `Cancel upload of ${name}`}
            className="relative -me-1 grid size-7 shrink-0 cursor-pointer place-items-center rounded-[8px] transition-transform duration-150 outline-none after:absolute after:-inset-2 focus-visible:outline-2 active:scale-[0.94]"
            data-action="remove"
            onClick={onLeave}
            style={{ backgroundColor: fill, color: muted }}
            type="button"
          >
            <X aria-hidden size={15} strokeWidth={2} />
          </button>
        ) : null}
      </div>
      <div className="mt-1.5 mb-3 flex h-[18px] items-center text-[12.5px]">
        <StatusLine
          error={error}
          muted={muted}
          onRetry={onRetry}
          phase={phase}
          progress={progress}
          shown={shown}
        />
      </div>
    </div>
  );
};

const useStages = (
  src: string,
  box: { height: number; width: number },
  options: { coarseCell: number; ink: string; paper: string },
  onReady: (stages: HTMLCanvasElement[]) => void,
  onUnreadable: () => void,
) => {
  const { coarseCell, ink, paper } = options;
  const handlers = useRef({ onReady, onUnreadable });

  useEffect(() => {
    handlers.current = { onReady, onUnreadable };
  }, [onReady, onUnreadable]);

  useEffect(() => {
    if (src === "" || box.width === 0 || box.height === 0) {
      return noop;
    }

    let cancelBuild = noop;
    const image = new Image();

    const timer = setTimeout(() => {
      image.src = src;
    }, 60);

    image.decoding = "async";
    image.addEventListener("load", () => {
      cancelBuild = buildStagesInSteps(
        image,
        {
          coarsest: coarseCell,
          density: Math.min(3, Math.max(2, window.devicePixelRatio || 1)),
          height: Math.round(box.height),
          ink: hexToRgb(ink),
          paper: hexToRgb(paper),
          width: Math.round(box.width),
        },
        (stages) => {
          handlers.current.onReady(stages);
        },
      );
    });
    image.addEventListener("error", () => {
      handlers.current.onUnreadable();
    });

    return () => {
      clearTimeout(timer);
      cancelBuild();
    };
  }, [box.height, box.width, coarseCell, ink, paper, src]);
};

type ZoneProps = Required<
  Pick<
    DitherUploadProps,
    | "accept"
    | "className"
    | "coarseCell"
    | "disabled"
    | "error"
    | "file"
    | "ink"
    | "paper"
    | "progress"
    | "rate"
    | "spotlightRadius"
  >
> &
  Pick<DitherUploadProps, "hint" | "maxSize" | "onFiles" | "onReject" | "onRemove" | "onRetry"> &
  Omit<ComponentProps<"div">, keyof DitherUploadProps>;

const sortFiles = (files: File[], accept: string, maxSize: number | undefined) => {
  const wrongType = files.filter((candidate) => !matchesAccept(candidate, accept));

  const tooBig = files.filter(
    (candidate) =>
      !wrongType.includes(candidate) && maxSize !== undefined && candidate.size > maxSize,
  );

  const good = files.filter(
    (candidate) => !wrongType.includes(candidate) && !tooBig.includes(candidate),
  );

  const reason =
    tooBig.length > 0
      ? `That file is over ${formatBytes(maxSize ?? 0)}`
      : "That file isn't an image";

  return { good, reason, rejected: [...wrongType, ...tooBig] };
};

const DitherUploadZone = ({
  accept,
  className,
  coarseCell,
  disabled,
  error,
  file,
  hint,
  ink,
  maxSize,
  onFiles,
  onReject,
  onRemove,
  onRetry,
  paper,
  progress,
  rate,
  spotlightRadius,
  style,
  ...props
}: ZoneProps) => {
  const reduced = useReducedMotion() === true;
  const [zone, dispatch] = useReducer(zoneReducer, initialZone);
  const [box, setBox] = useState({ height: 0, width: 0 });
  const zoneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sceneRef = useRef<SceneState>(createScene());

  const configRef = useRef<SceneConfig>({
    coarseCell,
    palette: paletteFor(ink, paper),
    reduced,
    spotlightRadius,
  });

  const wakeRef = useDitherCanvas(canvasRef, barRef, sceneRef, configRef);

  const shown = zone.leavingFile ?? file;
  const phase = phaseOf(shown, zone.leavingFile !== null, error, progress);
  const busy = phase !== "empty" && phase !== "leaving";
  const src = shown?.src ?? "";
  const palette = paletteFor(ink, paper);

  useEffect(() => {
    configRef.current = { coarseCell, palette: paletteFor(ink, paper), reduced, spotlightRadius };
    wakeRef.current();
  }, [coarseCell, ink, paper, reduced, spotlightRadius, wakeRef]);

  useEffect(() => {
    const scene = sceneRef.current;

    scene.target = clamp01(progress);
    scene.crawl = phase === "uploading";
    scene.failed = phase === "error";
    wakeRef.current();
  }, [phase, progress, wakeRef]);

  useEffect(() => {
    const scene = sceneRef.current;

    if (scene.src !== src) {
      scene.src = src;
      scene.stages = [];
      scene.reveal = 0;
      scene.q = 0;
      scene.fade = 1;
      wakeRef.current();
    }
  }, [src, wakeRef]);

  useEffect(() => {
    const element = zoneRef.current;

    if (!element) {
      return noop;
    }

    const observer = new ResizeObserver(() => {
      setBox({ height: element.clientHeight, width: element.clientWidth });
      wakeRef.current();
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
      clearTimeout(leaveTimer.current);
    };
  }, [wakeRef]);

  useStages(
    src,
    box,
    { coarseCell, ink, paper },
    (stages) => {
      if (sceneRef.current.src === src) {
        sceneRef.current.stages = stages;
        wakeRef.current();
      }
    },
    () => {
      dispatch({ src, type: "unreadable" });
    },
  );

  const local = (event: { clientX: number; clientY: number }) => {
    const rect = zoneRef.current?.getBoundingClientRect();

    return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : { x: -1, y: -1 };
  };

  const take = (files: File[]) => {
    const { good, reason, rejected } = sortFiles(files, accept, maxSize);

    if (rejected.length > 0) {
      onReject?.(rejected);
    }

    if (good.length > 0) {
      dispatch({ type: "accepted" });
      onFiles?.(good);
    } else if (files.length > 0) {
      dispatch({ reason, type: "refused" });
    }
  };

  const leave = () => {
    if (!shown || phase === "leaving") {
      return;
    }

    const scene = sceneRef.current;

    onRemove?.();

    if (reduced) {
      return;
    }

    scene.leavingAt = performance.now();
    scene.qAtLeave = scene.q;
    dispatch({ file: shown, type: "leave" });
    wakeRef.current();
    clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => {
      scene.leavingAt = 0;
      scene.q = 0;
      scene.fade = 1;
      dispatch({ type: "left" });
    }, LEAVE_MS + 40);
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();

    const open = phase === "empty" && !disabled;

    event.dataTransfer.dropEffect = open ? "copy" : "none";

    if (open) {
      const point = local(event);

      sceneRef.current.spot = { ...sceneRef.current.spot, target: 1, x: point.x, y: point.y };
      dispatch({ type: "dragOver" });
      wakeRef.current();
    }
  };

  const endDrag = () => {
    sceneRef.current.spot.target = 0;
    dispatch({ type: "dragEnded" });
    wakeRef.current();
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!(
      event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)
    )) {
      endDrag();
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    endDrag();

    if (phase === "empty" && !disabled) {
      sceneRef.current.origin = local(event);
      take([...event.dataTransfer.files]);
    }
  };

  const over = zone.over && phase === "empty";
  const borderColor = over ? ink : rgbString(palette.dot);

  return (
    <div
      data-slot="dither-upload"
      data-state={phase}
      className={cn(
        "w-full max-w-[440px] rounded-[22px] p-3 shadow-[0_1px_0_rgb(255_255_255/0.5)_inset,0_0_0_1px_rgb(0_0_0/0.06),0_18px_40px_-12px_rgb(0_0_0/0.45),0_4px_12px_-4px_rgb(0_0_0/0.2)]",
        className,
      )}
      style={{ backgroundColor: rgbString(palette.paper), color: ink, ...style }}
      {...props}
    >
      <div
        className="relative aspect-[16/10] w-full overflow-hidden rounded-[14px] has-[button:focus-visible]:outline-2 has-[button:focus-visible]:outline-offset-2"
        data-dither-zone=""
        onDragLeave={onDragLeave}
        onDragOver={onDragOver}
        onDrop={onDrop}
        ref={zoneRef}
        role="presentation"
        style={{
          backgroundColor: rgbString(mix(palette.paper, palette.ink, 0.05)),
          outlineColor: ink,
        }}
      >
        <canvas aria-hidden className="absolute inset-0 size-full" ref={canvasRef} />
        {phase === "empty" ? (
          <button
            aria-label="Upload an image"
            className="absolute inset-0 z-10 cursor-pointer outline-none disabled:cursor-not-allowed"
            disabled={disabled}
            onClick={() => {
              sceneRef.current.origin = { x: -1, y: -1 };
              inputRef.current?.click();
            }}
            type="button"
          />
        ) : null}
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full">
          <rect
            className={over ? "motion-safe:animate-[dither-upload-march_0.6s_linear_infinite]" : ""}
            fill="none"
            rx="13.25"
            stroke={busy ? "transparent" : borderColor}
            strokeDasharray="6 6"
            strokeWidth={over ? 1.5 : 1.25}
            style={{
              height: "calc(100% - 1.5px)",
              transition: "stroke 200ms ease, stroke-width 200ms ease",
              width: "calc(100% - 1.5px)",
            }}
            x="0.75"
            y="0.75"
          />
        </svg>
        <DropPrompt
          hint={
            hint ??
            (maxSize === undefined
              ? "or browse your files"
              : `or browse · up to ${formatBytes(maxSize)}`)
          }
          over={over}
          palette={palette}
          refused={zone.refused}
          visible={phase === "empty"}
        />
        {busy && zone.unreadableSrc === src ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span
              className="rounded-[10px] px-3 py-2 text-[13px] font-medium shadow-[0_0_0_1px_rgb(0_0_0/0.06)]"
              style={{ backgroundColor: rgbString(palette.paper) }}
            >
              No preview for this file
            </span>
          </div>
        ) : null}
      </div>
      <input
        accept={accept}
        hidden
        onChange={(event) => {
          take([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
        ref={inputRef}
        type="file"
      />
      <div
        className={cn("grid transition-[grid-template-rows,opacity] duration-300", EASE)}
        style={{ gridTemplateRows: busy ? "1fr" : "0fr", opacity: busy ? 1 : 0 }}
      >
        <div className="min-h-0 overflow-hidden">
          <UploadDetails
            error={error}
            onLeave={leave}
            onRetry={onRetry}
            palette={palette}
            phase={phase}
            progress={progress}
            rate={rate}
            removable={busy && onRemove !== undefined}
            shown={shown}
          />
          <div className="px-1 pb-1">
            <canvas aria-hidden className="block h-1.5 w-full" ref={barRef} />
            <progress
              aria-label="Upload progress"
              className="sr-only"
              max={100}
              value={Math.round(clamp01(progress) * 100)}
            />
          </div>
        </div>
      </div>
      <output className="sr-only">
        {announce(phase, shown?.name ?? "file", zone.refused, error)}
      </output>
      <style>
        {
          "@keyframes dither-upload-march{to{stroke-dashoffset:-12}}@keyframes dither-upload-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes dither-upload-rise{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}"
        }
      </style>
    </div>
  );
};

/**
 * An image upload where the picture is the progress. A dragged file lights an ordered-dither
 * spotlight under the pointer; dropped, the preview blooms from where it landed as one-bit dither
 * and resolves stage by stage, each finer stage dissolving in down a scan line as bytes land.
 */
export const DitherUpload = ({
  accept = "image/*",
  className = "",
  coarseCell = 10,
  disabled = false,
  error = "",
  file = null,
  ink = "#1f1b17",
  paper = "#f3eee6",
  progress = 0,
  rate = 0,
  spotlightRadius = 120,
  ...props
}: DitherUploadProps & Omit<ComponentProps<"div">, keyof DitherUploadProps>) => (
  <DitherUploadZone
    accept={accept}
    className={className}
    coarseCell={coarseCell}
    disabled={disabled}
    error={error}
    file={file}
    ink={ink}
    paper={paper}
    progress={progress}
    rate={rate}
    spotlightRadius={spotlightRadius}
    {...props}
  />
);
