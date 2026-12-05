const WIDTH = 2400;
const HEIGHT = 1500;

export const SCENES = ["dusk", "tide", "dunes"] as const;

export type SceneName = (typeof SCENES)[number];

const FILE_NAMES: Record<SceneName, string> = {
  dunes: "dune-field.jpg",
  dusk: "dusk-ridge.jpg",
  tide: "low-tide.jpg",
};

const ridge = (
  context: CanvasRenderingContext2D,
  baseY: number,
  amplitude: number,
  seed: number,
  fill: string | CanvasGradient,
) => {
  context.beginPath();
  context.moveTo(0, HEIGHT);

  for (let x = 0; x <= WIDTH; x += 12) {
    const y =
      baseY +
      Math.sin(x * 0.0021 + seed) * amplitude +
      Math.sin(x * 0.0057 + seed * 2.3) * amplitude * 0.42 +
      Math.sin(x * 0.019 + seed * 5.1) * amplitude * 0.08;

    context.lineTo(x, y);
  }

  context.lineTo(WIDTH, HEIGHT);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
};

const glow = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
) => {
  const gradient = context.createRadialGradient(x, y, 0, x, y, radius);

  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "rgb(255 255 255 / 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);
};

const paintDusk = (context: CanvasRenderingContext2D) => {
  const sky = context.createLinearGradient(0, 0, 0, HEIGHT);

  sky.addColorStop(0, "#2a2350");
  sky.addColorStop(0.42, "#a8527a");
  sky.addColorStop(0.62, "#f39a5b");
  sky.addColorStop(1, "#ffd59a");
  context.fillStyle = sky;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  glow(context, WIDTH * 0.64, HEIGHT * 0.6, 520, "rgb(255 236 190 / 0.9)");
  context.fillStyle = "#fff4d6";
  context.beginPath();
  context.arc(WIDTH * 0.64, HEIGHT * 0.6, 120, 0, Math.PI * 2);
  context.fill();
  ridge(context, HEIGHT * 0.58, 90, 1.3, "#6b3a63");
  ridge(context, HEIGHT * 0.7, 110, 4.1, "#43264a");
  ridge(context, HEIGHT * 0.83, 70, 7.9, "#22152b");
};

const paintTide = (context: CanvasRenderingContext2D) => {
  const sky = context.createLinearGradient(0, 0, 0, HEIGHT * 0.56);

  sky.addColorStop(0, "#7fb3d8");
  sky.addColorStop(0.7, "#f2d1b3");
  sky.addColorStop(1, "#ffb98a");
  context.fillStyle = sky;
  context.fillRect(0, 0, WIDTH, HEIGHT * 0.56);
  glow(context, WIDTH * 0.32, HEIGHT * 0.5, 420, "rgb(255 245 220 / 0.85)");
  context.fillStyle = "#fffaf0";
  context.beginPath();
  context.arc(WIDTH * 0.32, HEIGHT * 0.48, 96, 0, Math.PI * 2);
  context.fill();

  const sea = context.createLinearGradient(0, HEIGHT * 0.56, 0, HEIGHT);

  sea.addColorStop(0, "#3c6f86");
  sea.addColorStop(1, "#0f2733");
  context.fillStyle = sea;
  context.fillRect(0, HEIGHT * 0.56, WIDTH, HEIGHT * 0.44);

  for (let row = 0; row < 46; row += 1) {
    const y = HEIGHT * 0.565 + row * row * 0.32;
    const spread = 60 + row * 9;
    const alpha = Math.max(0, 0.75 - row * 0.015);

    context.fillStyle = `rgb(255 236 200 / ${String(alpha)})`;
    context.fillRect(
      WIDTH * 0.32 - spread / 2 + Math.sin(row * 1.7) * 30,
      y,
      spread,
      4 + row * 0.25,
    );
  }

  ridge(context, HEIGHT * 0.9, 40, 2.2, "#0a1a22");
};

const paintDunes = (context: CanvasRenderingContext2D) => {
  const sky = context.createLinearGradient(0, 0, 0, HEIGHT * 0.6);

  sky.addColorStop(0, "#1d3f73");
  sky.addColorStop(1, "#8fb6d9");
  context.fillStyle = sky;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  glow(context, WIDTH * 0.78, HEIGHT * 0.2, 300, "rgb(255 250 235 / 0.8)");
  context.fillStyle = "#fffdf5";
  context.beginPath();
  context.arc(WIDTH * 0.78, HEIGHT * 0.2, 70, 0, Math.PI * 2);
  context.fill();

  const lit = context.createLinearGradient(0, HEIGHT * 0.4, 0, HEIGHT);

  lit.addColorStop(0, "#f6c27a");
  lit.addColorStop(1, "#c9743b");
  ridge(context, HEIGHT * 0.52, 80, 0.4, lit);
  ridge(context, HEIGHT * 0.62, 120, 2.9, "#a4532a");

  const near = context.createLinearGradient(0, HEIGHT * 0.6, 0, HEIGHT);

  near.addColorStop(0, "#f0a860");
  near.addColorStop(1, "#7a3618");
  ridge(context, HEIGHT * 0.76, 90, 5.6, near);
  ridge(context, HEIGHT * 0.9, 50, 8.3, "#4a1f0e");
};

const addGrain = (context: CanvasRenderingContext2D) => {
  const image = context.getImageData(0, 0, WIDTH, HEIGHT);
  const { data } = image;
  let seed = 7;

  for (let index = 0; index < data.length; index += 4) {
    seed = (seed * 16_807) % 2_147_483_647;

    const noise = (seed / 2_147_483_647 - 0.5) * 22;

    data[index] = (data[index] ?? 0) + noise;
    data[index + 1] = (data[index + 1] ?? 0) + noise;
    data[index + 2] = (data[index + 2] ?? 0) + noise;
  }

  context.putImageData(image, 0, 0);
};

const PAINTERS: Record<SceneName, (context: CanvasRenderingContext2D) => void> = {
  dunes: paintDunes,
  dusk: paintDusk,
  tide: paintTide,
};

const cache = new Map<SceneName, File>();

const dataUrlToFile = (url: string, name: string) => {
  const binary = atob(url.slice(url.indexOf(",") + 1));
  const bytes = Uint8Array.from(binary, (character) => character.codePointAt(0) ?? 0);

  return new File([bytes], name, { type: "image/jpeg" });
};

export const sceneFile = (scene: SceneName) => {
  const cached = cache.get(scene);

  if (cached) {
    return cached;
  }

  const canvas = document.createElement("canvas");

  canvas.width = WIDTH;
  canvas.height = HEIGHT;

  const context = canvas.getContext("2d");

  if (!context) {
    return null;
  }

  PAINTERS[scene](context);
  addGrain(context);

  const file = dataUrlToFile(canvas.toDataURL("image/jpeg", 0.9), FILE_NAMES[scene]);

  cache.set(scene, file);

  return file;
};
