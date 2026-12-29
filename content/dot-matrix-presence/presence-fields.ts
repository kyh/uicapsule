export const presenceStates = ["idle", "listening", "thinking", "speaking"] as const;

export type PresenceState = (typeof presenceStates)[number];

export const HISTORY = 128;
export const HISTORY_RATE = 60;

const TAU = Math.PI * 2;
const DIM = 0.2;
const FIELD_DIM = 0.1;

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));

  return t * t * (3 - 2 * t);
};

export const hash = (value: number) => {
  const x = Math.sin(value * 127.1 + 311.7) * 43_758.5453;

  return x - Math.floor(x);
};

export const simulatedVoice = (t: number) => {
  const phrase = smoothstep(-0.95, -0.6, Math.sin(t * 1.35 + 0.9 * Math.sin(t * 0.6)));
  const syllable = 0.5 + 0.5 * Math.sin(t * 9.5 + 2.2 * Math.sin(t * 1.9));
  const stress = 0.68 + 0.32 * Math.sin(t * 2.6 + 1);

  return phrase * (0.18 + 0.82 * syllable * stress);
};

export interface PresenceFrame {
  gazeX: number;
  gazeY: number;
  history: Float32Array;
  historyHead: number;
  lid: number;
  phase: number;
}

const heard = ({ history, historyHead }: PresenceFrame, secondsAgo: number) => {
  const offset = clamp(Math.round(secondsAgo * HISTORY_RATE), 0, HISTORY - 1);

  return history[(historyHead - offset + HISTORY) % HISTORY] ?? 0;
};

const band = (distance: number, bright: number, dim: number) => {
  if (distance < bright) {
    return 1;
  }

  return distance < dim ? DIM : 0;
};

const idle = (x: number, y: number, frame: PresenceFrame) => {
  const { gazeX, gazeY, lid, phase } = frame;
  const radius = 0.6 + 0.07 * Math.sin(phase * 1.5);
  const eyeX = x - gazeX * 0.24;
  const eyeY = y - gazeY * 0.2;
  const squashed = Math.hypot(eyeX, eyeY / lid);
  const slope = squashed === 0 ? 1 : Math.hypot(eyeX, eyeY / (lid * lid)) / squashed;
  const rim = band(Math.abs(squashed - radius) / Math.max(1, slope), 0.1, 0.19);

  if (rim > 0 || squashed > radius) {
    return rim;
  }

  const pupil = Math.hypot(x - gazeX * 0.52, y - gazeY * 0.46);

  return band(pupil, 0.15, 0.27);
};

const waveHeight = (x: number, frame: PresenceFrame) => {
  const along = x - frame.gazeX * 0.7;
  const attention = Math.exp(-along * along * 1.15);
  const loudness = heard(frame, Math.max(0, 1.25 - Math.abs(along)) * 0.5);

  return (0.2 + 0.95 * loudness) * attention * Math.sin(along * 6.2 + frame.phase * 5.5);
};

const listening = (x: number, y: number, frame: PresenceFrame) => {
  const height = waveHeight(x, frame);
  const slope = (waveHeight(x + 0.04, frame) - height) / 0.04;
  const distance = Math.abs(y - frame.gazeY * 0.34 - height) / Math.hypot(1, slope);

  return band(distance, 0.055, 0) || FIELD_DIM;
};

const thinking = (x: number, y: number, frame: PresenceFrame) => {
  const spiralX = x - frame.gazeX * 0.3;
  const spiralY = y - frame.gazeY * 0.26;
  const distance = Math.hypot(spiralX, spiralY);

  if (distance < 0.34) {
    return band(Math.hypot(x - frame.gazeX * 0.4, y - frame.gazeY * 0.35), 0.07, 0.17);
  }

  const orbit = Math.sin(
    distance * 9 - frame.phase * 4.2 + Math.atan2(spiralY, spiralX) * 3 + TAU / 4,
  );

  if (orbit > 0.8) {
    return 1;
  }

  return orbit > 0.4 ? DIM : 0;
};

const speaking = (x: number, y: number, frame: PresenceFrame) => {
  const mouthX = Math.abs(x - frame.gazeX * 0.22);
  const lens = 1 - (mouthX / 1.12) ** 2;

  if (lens <= 0) {
    return 0;
  }

  const opening = (0.05 + 0.86 * heard(frame, mouthX * 0.78)) * lens;

  return band(Math.abs(y - frame.gazeY * 0.2) - opening, 0, 0.12);
};

const fields = { idle, listening, speaking, thinking };

export const sampleField = (state: PresenceState, x: number, y: number, frame: PresenceFrame) =>
  fields[state](x, y, frame);
