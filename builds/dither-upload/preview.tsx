"use client";

import { useEffect, useRef, useState } from "react";

import type { SceneName } from "./demo-scenes";
import { DitherUpload } from "./dither-upload";
import { useAutoTour } from "./use-auto-tour";
import { useSimulatedUpload } from "./use-simulated-upload";

export const controls = {
  autoplay: { default: true, group: "Demo", label: "Auto tour", type: "boolean" },
  scene: {
    default: "cycle",
    group: "Demo",
    label: "Tour photo",
    options: [
      { label: "Cycle", value: "cycle" },
      { label: "Dusk ridge", value: "dusk" },
      { label: "Low tide", value: "tide" },
      { label: "Dune field", value: "dunes" },
    ],
    type: "select",
  },
  uploadTime: {
    default: 6,
    group: "Demo",
    label: "Upload time (s)",
    max: 14,
    min: 2,
    step: 0.5,
    type: "number",
  },
  failAt: {
    default: "never",
    group: "Demo",
    label: "Fail upload",
    options: [
      { label: "Never", value: "never" },
      { label: "At 40%", value: "40" },
      { label: "At 75%", value: "75" },
    ],
    type: "select",
  },
  maxSizeMb: {
    default: 20,
    group: "Demo",
    label: "Max size (MB)",
    max: 50,
    min: 1,
    step: 1,
    type: "number",
  },
  ink: { default: "#1f1b17", group: "Look", label: "Ink", type: "color" },
  paper: { default: "#f3eee6", group: "Look", label: "Paper", type: "color" },
  coarseCell: {
    default: 10,
    group: "Look",
    label: "Coarsest dither (px)",
    max: 18,
    min: 6,
    step: 1,
    type: "number",
  },
  spotlight: {
    default: 120,
    group: "Look",
    label: "Spotlight radius",
    max: 200,
    min: 60,
    step: 5,
    type: "number",
  },
} as const;

interface PreviewProps {
  autoplay: boolean;
  coarseCell: number;
  failAt: "40" | "75" | "never";
  ink: string;
  maxSizeMb: number;
  paper: string;
  scene: "cycle" | SceneName;
  spotlight: number;
  uploadTime: number;
}

const describe = (src: string, onSize: (dimensions: string) => void) => {
  const image = new Image();

  image.addEventListener("load", () => {
    onSize(`${String(image.naturalWidth)} × ${String(image.naturalHeight)}`);
  });
  image.src = src;
};

const Preview = ({
  autoplay = controls.autoplay.default,
  coarseCell = controls.coarseCell.default,
  failAt = controls.failAt.default,
  ink = controls.ink.default,
  maxSizeMb = controls.maxSizeMb.default,
  paper = controls.paper.default,
  scene = controls.scene.default,
  spotlight = controls.spotlight.default,
  uploadTime = controls.uploadTime.default,
}: Partial<PreviewProps>) => {
  const [upload, dispatch] = useSimulatedUpload(
    uploadTime,
    failAt === "never" ? 0 : Number(failAt) / 100,
  );

  const [ghost, setGhost] = useState({ name: "", src: "" });
  const rootRef = useRef<HTMLElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef(upload.status);

  useEffect(() => {
    statusRef.current = upload.status;
  }, [upload.status]);

  useAutoTour({ enabled: autoplay, ghostRef, onGhost: setGhost, rootRef, scene, statusRef });

  const start = (files: File[]) => {
    const [picked] = files;

    if (!picked) {
      return;
    }

    const src = URL.createObjectURL(picked);

    dispatch({ file: { name: picked.name, size: picked.size, src }, type: "start" });
    describe(src, (dimensions) => {
      dispatch({ dimensions, src, type: "describe" });
    });
  };

  const remove = () => {
    const src = upload.file?.src;

    dispatch({ type: "clear" });

    if (src !== undefined) {
      setTimeout(() => {
        URL.revokeObjectURL(src);
      }, 2000);
    }
  };

  return (
    <main
      className="relative flex h-dvh items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgb(255_214_170/0.16)_0%,transparent_70%),linear-gradient(180deg,#24201c_0%,#171411_60%,#0e0c0a_100%)] p-4"
      ref={rootRef}
    >
      <DitherUpload
        coarseCell={coarseCell}
        error={
          upload.status === "failed" ? "Connection dropped. The bytes so far are kept." : undefined
        }
        file={upload.file}
        ink={ink}
        maxSize={maxSizeMb * 1e6}
        onFiles={start}
        onRemove={remove}
        onRetry={() => {
          dispatch({ type: "retry" });
        }}
        paper={paper}
        progress={upload.progress}
        rate={upload.status === "uploading" ? upload.rate : undefined}
        spotlightRadius={spotlight}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 z-20 opacity-0 will-change-transform"
        ref={ghostRef}
      >
        <div className="-translate-x-1/2 -translate-y-1/2 rotate-[-4deg]">
          <div className="w-[92px] overflow-hidden rounded-[10px] bg-white p-1 shadow-[0_0_0_1px_rgb(0_0_0/0.08),0_14px_30px_-8px_rgb(0_0_0/0.55)]">
            {ghost.src === "" ? null : (
              <img
                alt=""
                className="block aspect-[16/10] w-full rounded-[6px] object-cover"
                src={ghost.src}
              />
            )}
            <div className="truncate px-0.5 pt-1 font-mono text-[9px] text-neutral-600">
              {ghost.name}
            </div>
          </div>
        </div>
        <svg
          className="absolute top-0 left-0 drop-shadow-[0_1px_2px_rgb(0_0_0/0.5)]"
          fill="none"
          height="22"
          viewBox="0 0 16 22"
          width="16"
        >
          <path
            d="M1 1v16.5l4.2-4 2.9 6.6 2.6-1.1-2.9-6.5H13L1 1Z"
            fill="#fff"
            stroke="#111"
            strokeLinejoin="round"
            strokeWidth="1.2"
          />
        </svg>
      </div>
    </main>
  );
};

export default Preview;
