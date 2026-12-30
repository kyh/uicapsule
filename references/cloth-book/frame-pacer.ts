const QUALITY = [1, 0.7, 0.5];
const SAMPLE_SECONDS = 0.8;
const SMOOTH_FPS = 45;
const WORTHWHILE_GAIN = 1.1;
const PAUSE_SECONDS = 1;

/** Lowers the drawing resolution while frames run slow, and only keeps it lower if that helps. */
export const createFramePacer = () => {
  let level = 0;
  let frames = 0;
  let elapsed = 0;
  let slowFps = 0;
  let isSettling = true;
  let isDone = false;

  const judge = (fps: number) => {
    if (slowFps > 0 && fps < slowFps * WORTHWHILE_GAIN) {
      level -= 1;
      isDone = true;
    } else if (fps < SMOOTH_FPS && level < QUALITY.length - 1) {
      level += 1;
      slowFps = fps;
      isSettling = true;
    } else {
      slowFps = 0;
    }
  };

  return (seconds: number) => {
    if (!isDone && seconds < PAUSE_SECONDS) {
      frames += 1;
      elapsed += seconds;

      if (elapsed >= SAMPLE_SECONDS) {
        const fps = frames / elapsed;

        frames = 0;
        elapsed = 0;

        if (isSettling) {
          isSettling = false;
        } else {
          judge(fps);
        }
      }
    }

    return QUALITY[level] ?? 1;
  };
};
