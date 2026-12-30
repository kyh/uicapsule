import { useEffect, useRef, useState } from "react";

type BreathState = "asking" | "blocked" | "off" | "on";

const FLOOR = 0.055;

const listen = async (onBreath: (strength: number, seconds: number) => void) => {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { autoGainControl: false, echoCancellation: false, noiseSuppression: false },
  });

  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  context.createMediaStreamSource(stream).connect(analyser);

  const samples = new Float32Array(analyser.fftSize);
  let frame = 0;
  let last = performance.now();

  const read = (now: number) => {
    frame = requestAnimationFrame(read);
    analyser.getFloatTimeDomainData(samples);

    const loudness = Math.sqrt(
      samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length,
    );

    onBreath(Math.min(1, Math.max(0, loudness - FLOOR) * 6), Math.min(0.05, (now - last) / 1000));
    last = now;
  };

  frame = requestAnimationFrame(read);

  return () => {
    cancelAnimationFrame(frame);

    for (const track of stream.getTracks()) {
      track.stop();
    }

    void context.close();
  };
};

export const useBreath = (onBreath: (strength: number, seconds: number) => void) => {
  const [state, setState] = useState<BreathState>("off");
  const stopRef = useRef<(() => void) | null>(null);
  const turnRef = useRef(0);

  useEffect(
    () => () => {
      turnRef.current += 1;
      stopRef.current?.();
    },
    [],
  );

  const toggle = async (next: boolean) => {
    turnRef.current += 1;
    const turn = turnRef.current;
    stopRef.current?.();
    stopRef.current = null;

    if (!next) {
      setState("off");

      return;
    }

    setState("asking");

    try {
      const stop = await listen(onBreath);

      if (turn === turnRef.current) {
        stopRef.current = stop;
        setState("on");
      } else {
        stop();
      }
    } catch {
      if (turn === turnRef.current) {
        setState("blocked");
      }
    }
  };

  return { state, toggle };
};
