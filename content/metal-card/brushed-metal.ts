const WIDTH = 960;
const HEIGHT = 600;
const STREAKS = 5200;

const createRandom = (seed: number) => {
  let state = seed;

  return () => {
    state = (state * 16_807) % 2_147_483_647;

    return state / 2_147_483_647;
  };
};

export const paintBrushedMetal = () => {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const random = createRandom(4817);

  canvas.width = WIDTH;
  canvas.height = HEIGHT;

  if (!context) {
    return "none";
  }

  for (let y = 0; y < HEIGHT; y += 1) {
    context.fillStyle = `rgb(255 255 255 / ${(random() ** 2 * 0.34).toFixed(3)})`;
    context.fillRect(0, y, WIDTH, 1);
  }

  for (let index = 0; index < STREAKS; index += 1) {
    const length = 60 + random() ** 2 * WIDTH * 0.8;
    const x = random() * (WIDTH + length) - length;
    const y = Math.floor(random() * HEIGHT);
    const streak = context.createLinearGradient(x, 0, x + length, 0);
    const alpha = (random() ** 3 * 0.42).toFixed(3);

    streak.addColorStop(0, "rgb(255 255 255 / 0)");
    streak.addColorStop(0.5, `rgb(255 255 255 / ${alpha})`);
    streak.addColorStop(1, "rgb(255 255 255 / 0)");
    context.fillStyle = streak;
    context.fillRect(x, y, length, 1);
  }

  return `url(${canvas.toDataURL("image/png")})`;
};
