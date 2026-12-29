"use client";

import { useEffect, useReducer } from "react";
import { BlobImageLoader } from "./blob-image-loader";

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=900&h=1125&fit=crop&q=80`;

const GALAXY =
  "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=900&h=1125&fit=crop&q=80";

const PICTURES = [
  { alt: "The Milky Way over a snowy mountain ridge", src: GALAXY },
  { alt: "Yellow poppies against a blue sky", src: photo("1490750967868-88aa4486c946") },
  { alt: "A sea of clouds under alpine peaks at dusk", src: photo("1506905925346-21bda4d32df4") },
  { alt: "Blue and red ink curling through water", src: photo("1541701494587-cb58502866ab") },
];

export const controls = {
  picture: {
    default: GALAXY,
    group: "Picture",
    label: "First picture",
    options: [
      {
        label: "Milky Way",
        value:
          "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=900&h=1125&fit=crop&q=80",
      },
      {
        label: "Poppies",
        value:
          "https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=900&h=1125&fit=crop&q=80",
      },
      {
        label: "Sea of clouds",
        value:
          "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=900&h=1125&fit=crop&q=80",
      },
      {
        label: "Ink",
        value:
          "https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=900&h=1125&fit=crop&q=80",
      },
    ],
    type: "image",
  },
  status: {
    default: "",
    group: "Picture",
    label: "Status line",
    placeholder: "Rotating lines",
    type: "text",
  },
  duration: {
    default: 4.5,
    group: "Picture",
    label: "Seconds to finish",
    max: 15,
    min: 1,
    step: 0.5,
    type: "number",
  },
  measured: { default: true, group: "Picture", label: "Known progress", type: "boolean" },
  autoLoop: { default: true, group: "Picture", label: "Loop by itself", type: "boolean" },
  size: {
    default: 1.2,
    group: "Blob",
    label: "Size",
    max: 1.8,
    min: 0.6,
    step: 0.05,
    type: "number",
  },
  speed: {
    default: 1,
    group: "Blob",
    label: "Kneading",
    max: 3,
    min: 0,
    step: 0.1,
    type: "number",
  },
  viscosity: {
    default: 0.16,
    group: "Blob",
    label: "Viscosity",
    max: 0.45,
    min: 0.02,
    step: 0.01,
    type: "number",
  },
  splash: {
    default: 9,
    group: "Blob",
    label: "Splash drops",
    max: 12,
    min: 0,
    type: "stepper",
  },
  sparks: { default: 7, group: "Blob", label: "Sparks", max: 24, min: 0, step: 1, type: "number" },
  color: { default: "#ff007a", group: "Look", label: "Blob color", type: "color" },
  backdrop: { default: "#000000", group: "Look", label: "Card color", type: "color" },
  background: { default: "#111111", group: "Look", label: "Background", type: "color" },
  grid: { default: true, group: "Look", label: "Grid", type: "boolean" },
} as const;

interface PreviewProps {
  picture: string;
  status: string;
  duration: number;
  measured: boolean;
  autoLoop: boolean;
  size: number;
  speed: number;
  viscosity: number;
  splash: number;
  sparks: number;
  color: string;
  backdrop: string;
  background: string;
  grid: boolean;
}

const TICK = 0.1;
const REST = 3;

interface Job {
  round: number;
  elapsed: number;
  idle: number;
}

type JobAction =
  | { type: "tick"; duration: number; loop: boolean }
  | { type: "again" }
  | { type: "touch" };

const work = (job: Job, action: JobAction) => {
  if (action.type === "again") {
    return { elapsed: 0, idle: 0, round: job.round + 1 };
  }

  if (action.type === "touch") {
    return { ...job, idle: -REST };
  }

  if (job.elapsed < action.duration) {
    const rush = 0.55 + 0.9 * Math.abs(Math.sin(job.elapsed * 2.1));

    return { ...job, elapsed: job.elapsed + TICK * rush, idle: 0 };
  }

  if (!action.loop) {
    return job;
  }

  return job.idle >= REST
    ? { elapsed: 0, idle: 0, round: job.round + 1 }
    : { ...job, idle: job.idle + TICK };
};

interface GenerationOptions {
  picture: string;
  duration: number;
  measured: boolean;
  autoLoop: boolean;
}

const useGeneration = ({ picture, duration, measured, autoLoop }: GenerationOptions) => {
  const [{ round, elapsed }, dispatch] = useReducer(work, { elapsed: 0, idle: 0, round: 0 });

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        dispatch({ duration, loop: autoLoop, type: "tick" });
      }
    }, TICK * 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [autoLoop, duration]);

  useEffect(() => {
    const touch = () => {
      dispatch({ type: "touch" });
    };

    window.addEventListener("pointermove", touch);
    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", touch);

    return () => {
      window.removeEventListener("pointermove", touch);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
    };
  }, []);

  const start = picture === "" ? 0 : PICTURES.findIndex(({ src }) => src === picture);
  const listed = PICTURES.at((start + round) % PICTURES.length);
  const result = start === -1 || !listed ? { alt: "Your picture", src: picture } : listed;
  const done = elapsed >= duration;

  return {
    ...result,
    onRegenerate: () => {
      dispatch({ type: "again" });
    },
    progress: measured ? Math.min((elapsed / duration) * 100, 100) : null,
    src: done || measured ? result.src : undefined,
  };
};

const Preview = ({
  picture = controls.picture.default,
  status = controls.status.default,
  duration = controls.duration.default,
  measured = controls.measured.default,
  autoLoop = controls.autoLoop.default,
  size = controls.size.default,
  speed = controls.speed.default,
  viscosity = controls.viscosity.default,
  splash = controls.splash.default,
  sparks = controls.sparks.default,
  color = controls.color.default,
  backdrop = controls.backdrop.default,
  background = controls.background.default,
  grid = controls.grid.default,
}: Partial<PreviewProps>) => {
  const generation = useGeneration({ autoLoop, duration, measured, picture });

  return (
    <main
      className="flex h-dvh items-center justify-center overflow-hidden"
      style={{ backgroundColor: background }}
    >
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Inter:wght@500&display=swap"
        precedence="default"
      />
      <BlobImageLoader
        className="w-[min(430px,90vw,72dvh)]"
        backdrop={backdrop}
        color={color}
        grid={grid}
        size={size}
        sparks={sparks}
        speed={speed}
        splash={splash}
        status={status === "" ? undefined : status}
        viscosity={viscosity}
        {...generation}
      />
    </main>
  );
};

export default Preview;
