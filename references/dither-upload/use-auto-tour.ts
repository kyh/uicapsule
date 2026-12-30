import { useEffect } from "react";
import type { RefObject } from "react";

import { SCENES, sceneFile } from "./demo-scenes";
import type { SceneName } from "./demo-scenes";

type UploadStatus = "done" | "failed" | "idle" | "uploading";

interface Step {
  enter?: () => void;
  frame?: (t: number) => void;
  ms: number;
  until?: () => boolean;
}

interface TourOptions {
  enabled: boolean;
  ghostRef: RefObject<HTMLDivElement | null>;
  onGhost: (ghost: { name: string; src: string }) => void;
  rootRef: RefObject<HTMLElement | null>;
  scene: "cycle" | SceneName;
  statusRef: RefObject<UploadStatus>;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const bezier = (from: number, bend: number, to: number, t: number) =>
  (1 - t) ** 2 * from + 2 * (1 - t) * t * bend + t * t * to;

const inside = (rect: DOMRect, x: number, y: number) =>
  x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

export const useAutoTour = ({
  enabled,
  ghostRef,
  onGhost,
  rootRef,
  scene,
  statusRef,
}: TourOptions) => {
  useEffect(() => {
    const root = rootRef.current;
    const ghost = ghostRef.current;

    if (!enabled || !root || !ghost) {
      return () => null;
    }

    const zone = () => root.querySelector<HTMLElement>("[data-dither-zone]");
    let ghostUrl = "";
    let round = 0;
    let steps: Step[] = [];
    let stepIndex = 0;
    let stepStart = performance.now();
    let entered = -1;
    let frame = 0;
    let stopped = false;

    const place = (x: number, y: number, scale: number, opacity: number) => {
      const rect = root.getBoundingClientRect();

      ghost.style.transform = `translate3d(${String(x - rect.left)}px, ${String(y - rect.top)}px, 0) scale(${String(scale)})`;
      ghost.style.opacity = String(opacity);
    };

    const drag = (
      type: "dragover" | "drop",
      point: { x: number; y: number },
      transfer: DataTransfer,
    ) => {
      const target = zone();

      if (target && inside(target.getBoundingClientRect(), point.x, point.y)) {
        target.dispatchEvent(
          new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: point.x,
            clientY: point.y,
            dataTransfer: transfer,
          }),
        );
      }
    };

    const click = (action: string) => {
      root.querySelector<HTMLButtonElement>(`[data-action='${action}']`)?.click();
    };

    const roundSteps = () => {
      const name = scene === "cycle" ? (SCENES[round % SCENES.length] ?? "dusk") : scene;
      const file = sceneFile(name);
      const rect = zone()?.getBoundingClientRect();

      if (!file || !rect) {
        return [];
      }

      URL.revokeObjectURL(ghostUrl);
      ghostUrl = URL.createObjectURL(file);
      onGhost({ name: file.name, src: ghostUrl });

      const transfer = new DataTransfer();

      transfer.items.add(file);

      const from = { x: rect.right + 70, y: rect.bottom + 110 };
      const bend = { x: rect.right - rect.width * 0.1, y: rect.top + rect.height * 0.35 };
      const to = { x: rect.left + rect.width * 0.4, y: rect.top + rect.height * 0.5 };
      let last = to;

      const plan: Step[] = [
        { ms: 4000, until: () => statusRef.current === "idle" },
        { ms: round === 0 ? 700 : 450 },
        {
          frame: (t) => {
            const e = easeInOut(t);

            last = { x: bezier(from.x, bend.x, to.x, e), y: bezier(from.y, bend.y, to.y, e) };
            place(last.x, last.y, 1, Math.min(1, t * 4));
            drag("dragover", last, transfer);
          },
          ms: 1100,
        },
        {
          frame: (t) => {
            last = {
              x: to.x + Math.sin(t * Math.PI * 2) * rect.width * 0.12,
              y: to.y - Math.sin(t * Math.PI) * rect.height * 0.12,
            };
            place(last.x, last.y, 1, 1);
            drag("dragover", last, transfer);
          },
          ms: 1000,
        },
        {
          enter: () => {
            drag("drop", last, transfer);
          },
          frame: (t) => {
            place(last.x, last.y, 1 - t * 0.4, 1 - t);
          },
          ms: 180,
        },
        { ms: 30_000, until: () => statusRef.current === "done" || statusRef.current === "failed" },
        {
          frame: (t) => {
            if (t >= 1 && statusRef.current === "failed") {
              click("retry");
            }
          },
          ms: 1500,
          until: () => statusRef.current !== "failed",
        },
        { ms: 30_000, until: () => statusRef.current === "done" },
        {
          frame: (t) => {
            if (t >= 1) {
              click("remove");
            }
          },
          ms: 2600,
        },
        { ms: 1100 },
      ];

      return plan;
    };

    const tick = (now: number) => {
      if (stopped) {
        return;
      }

      if (stepIndex >= steps.length) {
        steps = roundSteps();
        round += 1;
        stepIndex = 0;
        entered = -1;
        stepStart = now;
      }

      const step = steps[stepIndex];

      if (step && entered !== stepIndex) {
        entered = stepIndex;
        step.enter?.();
      }

      if (step) {
        const elapsed = now - stepStart;
        const t = Math.min(1, elapsed / step.ms);

        step.frame?.(t);

        const finished = step.until ? step.until() || t >= 1 : t >= 1;

        if (finished) {
          stepIndex += 1;
          stepStart = now;
        }
      }

      frame = requestAnimationFrame(tick);
    };

    const stop = (event: Event) => {
      if (event.isTrusted) {
        stopped = true;
        cancelAnimationFrame(frame);
        ghost.style.opacity = "0";
      }
    };

    root.addEventListener("pointerdown", stop, true);
    root.addEventListener("dragenter", stop, true);
    frame = requestAnimationFrame(tick);

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      root.removeEventListener("pointerdown", stop, true);
      root.removeEventListener("dragenter", stop, true);
      ghost.style.opacity = "0";
      zone()?.dispatchEvent(new DragEvent("dragleave", { bubbles: true }));
      URL.revokeObjectURL(ghostUrl);
    };
  }, [enabled, ghostRef, onGhost, rootRef, scene, statusRef]);
};
