import { useEffect, useRef } from "react";
import type { RefObject } from "react";

import {
  advanceScene,
  composePhoto,
  drawBar,
  drawScanLine,
  drawSpotlight,
  isReady,
  sceneIsMoving,
  sizeCanvas,
} from "./dither-scene";
import type { SceneConfig, SceneState } from "./dither-scene";

const offscreen = () => {
  const canvas = document.createElement("canvas");

  return { canvas, context: canvas.getContext("2d") };
};

export const useDitherCanvas = (
  canvasRef: RefObject<HTMLCanvasElement | null>,
  barRef: RefObject<HTMLCanvasElement | null>,
  sceneRef: RefObject<SceneState>,
  configRef: RefObject<SceneConfig>,
) => {
  const wakeRef = useRef(() => null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    const photo = offscreen();
    const scratch = offscreen();

    if (!canvas || !context || !photo.context || !scratch.context) {
      return () => null;
    }

    const photoContext = photo.context;
    const scratchContext = scratch.context;
    let frame = 0;
    let running = false;
    let last = 0;

    const draw = (now: number, dt: number) => {
      const scene = sceneRef.current;
      const config = configRef.current;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const dpr = Math.min(3, window.devicePixelRatio || 1);

      if (width === 0 || height === 0) {
        return false;
      }

      sizeCanvas(canvas, width, height, dpr);
      advanceScene(scene, config, now, dt);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);

      const surface = { context, height, width };
      const ready = isReady(scene);

      if (!ready || scene.reveal < 1 || scene.fade < 1) {
        drawSpotlight(surface, scene, config);
      }

      if (ready) {
        composePhoto(
          {
            dpr,
            photo: { canvas: photo.canvas, context: photoContext, height, width },
            scratch: { canvas: scratch.canvas, context: scratchContext, height, width },
          },
          scene,
          config,
        );
        context.drawImage(photo.canvas, 0, 0, width, height);
        drawScanLine(surface, scene);
      }

      if (barRef.current) {
        drawBar(barRef.current, scene, config, { dpr, now });
      }

      return sceneIsMoving(scene, config);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);

      last = now;

      if (draw(now, dt)) {
        frame = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    wakeRef.current = () => {
      if (!running) {
        running = true;
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }

      return null;
    };

    wakeRef.current();

    return () => {
      cancelAnimationFrame(frame);
      running = false;
      wakeRef.current = () => null;
    };
  }, [barRef, canvasRef, configRef, sceneRef]);

  return wakeRef;
};
