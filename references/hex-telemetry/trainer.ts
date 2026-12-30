export const schedules = ["cosine", "step", "triangle"] as const;

export type Schedule = (typeof schedules)[number];

export interface Hyperparameters {
  /** Mini-batch size, 16 to 128. */
  batch: number;
  /** Weight retention, 0.1 to 1. Lower shrinks the weights harder every step. */
  decay: number;
  /** Learning rate, 0.001 to 0.1. */
  learningRate: number;
  /** Momentum as an 8-bit register, 0 to 255. */
  momentum: number;
  /** Shape the learning rate cycles through. */
  schedule: Schedule;
}

export type Flag = "ACT" | "BST" | "CLP" | "NEW";

export interface Reading {
  accuracy: number;
  bytes: readonly [number, number];
  flag: Flag;
  gradient: number;
  loss: number;
  rate: number;
  shard: number;
  step: number;
  /** Direction of the loss since the step before: -1, 0 or 1. */
  trend: number;
}

const HIDDEN = 16;
const HELD_OUT = 160;
export const CLIP = 0.6;
const CYCLE = 40;
const SECOND_MOMENT = 0.985;
const HISTORY = 1400;

export const PARAMETER_COUNT = HIDDEN * 4 + 1;

const createRandom = (seed: number) => {
  let state = Math.trunc(seed * 2_654_435_761) % 4_294_967_296;

  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;

    return state / 4_294_967_296;
  };
};

const scheduleAt = (schedule: Schedule, step: number) => {
  const turn = (step % CYCLE) / CYCLE;

  if (schedule === "step") {
    return turn > 0.25 && turn < 0.75 ? 1 : 0.15;
  }

  return schedule === "triangle"
    ? 1 - 0.85 * Math.abs(2 * turn - 1)
    : 0.575 - 0.425 * Math.cos(turn * Math.PI * 2);
};

const createTask = (random: () => number) => {
  const angle = random() * Math.PI * 2;
  const phase = random() * Math.PI * 2;
  const bend = 0.6 + random() * 0.8;

  return (x: number, y: number) => {
    const along = x * Math.cos(angle) + y * Math.sin(angle);
    const across = y * Math.cos(angle) - x * Math.sin(angle);

    return Math.sin(3.1 * along + bend * across * across + phase) > 0 ? 1 : 0;
  };
};

const hashWeights = (weights: Float32Array) => {
  const words = new Uint32Array(weights.buffer);
  let hash = 0;

  for (const word of words) {
    hash = (hash * 31 + (word % 1_000_003)) % 1_000_000_007;
  }

  return [hash % 256, Math.trunc(hash / 256) % 256] as const;
};

export interface TrainerOptions {
  seed: number;
  shardEvery: number;
}

export const createTrainer = ({ seed, shardEvery }: TrainerOptions) => {
  const random = createRandom(seed + 1);
  const weights = Float32Array.from({ length: PARAMETER_COUNT }, () => (random() - 0.5) * 1.6);
  const velocity = new Float32Array(PARAMETER_COUNT);
  const energy = new Float32Array(PARAMETER_COUNT);
  const gradients = new Float32Array(PARAMETER_COUNT);
  const hidden = new Float32Array(HIDDEN);
  const readings: Reading[] = [];
  let label = createTask(random);
  let shard = 0;
  let step = 0;
  let best = Number.POSITIVE_INFINITY;

  const weight = (index: number) => weights[index] ?? 0;

  const forward = (x: number, y: number) => {
    let sum = weight(HIDDEN * 4);

    for (let unit = 0; unit < HIDDEN; unit += 1) {
      const value = Math.tanh(
        weight(unit) * x + weight(HIDDEN + unit) * y + weight(HIDDEN * 2 + unit),
      );

      hidden[unit] = value;
      sum += value * weight(HIDDEN * 3 + unit);
    }

    return 1 / (1 + Math.exp(-sum));
  };

  const accumulate = (index: number, amount: number) => {
    gradients[index] = (gradients[index] ?? 0) + amount;
  };

  const learnFrom = (batch: number) => {
    let loss = 0;

    gradients.fill(0);

    for (let sample = 0; sample < batch; sample += 1) {
      const x = random() * 2 - 1;
      const y = random() * 2 - 1;
      const target = label(x, y);
      const guess = Math.min(1 - 1e-5, Math.max(1e-5, forward(x, y)));
      const error = (guess - target) / batch;

      loss -= Math.log(target === 1 ? guess : 1 - guess) / batch;
      accumulate(HIDDEN * 4, error);

      for (let unit = 0; unit < HIDDEN; unit += 1) {
        const value = hidden[unit] ?? 0;
        const back = error * weight(HIDDEN * 3 + unit) * (1 - value * value);

        accumulate(HIDDEN * 3 + unit, error * value);
        accumulate(unit, back * x);
        accumulate(HIDDEN + unit, back * y);
        accumulate(HIDDEN * 2 + unit, back);
      }
    }

    return loss;
  };

  const update = (rate: number, { decay, momentum }: Hyperparameters) => {
    const norm = Math.hypot(...gradients);
    const scale = norm > CLIP ? CLIP / norm : 1;
    const carry = momentum / 256;
    const keep = 1 - (1 - decay) * 0.012;

    for (let index = 0; index < PARAMETER_COUNT; index += 1) {
      const gradient = (gradients[index] ?? 0) * scale;
      const speed = carry * (velocity[index] ?? 0) + (1 - carry) * gradient;

      const power =
        SECOND_MOMENT * (energy[index] ?? 0) + (1 - SECOND_MOMENT) * gradient * gradient;

      velocity[index] = speed;
      energy[index] = power;
      weights[index] = weight(index) * keep - (rate * speed) / (Math.sqrt(power) + 0.004);
    }

    return norm;
  };

  const measure = () => {
    const held = createRandom(shard * 7 + seed + 3);
    let correct = 0;

    for (let sample = 0; sample < HELD_OUT; sample += 1) {
      const x = held() * 2 - 1;
      const y = held() * 2 - 1;

      correct += forward(x, y) > 0.5 === (label(x, y) === 1) ? 1 : 0;
    }

    return correct / HELD_OUT;
  };

  const flagFor = (fresh: boolean, norm: number, loss: number) => {
    if (fresh) {
      return "NEW";
    }

    if (norm > CLIP) {
      return "CLP";
    }

    return loss < best ? "BST" : "ACT";
  };

  return {
    advance: (parameters: Hyperparameters) => {
      const fresh = step > 0 && step % shardEvery === 0;

      if (fresh) {
        shard += 1;
        label = createTask(random);
        best = Number.POSITIVE_INFINITY;
      }

      const rate = parameters.learningRate * scheduleAt(parameters.schedule, step);
      const loss = learnFrom(parameters.batch);
      const gradient = update(rate, parameters);
      const before = readings.at(-1)?.loss ?? loss;
      const change = loss - before;
      const flag = flagFor(fresh, gradient, loss);

      best = Math.min(best, loss);
      readings.push({
        accuracy: measure(),
        bytes: hashWeights(weights),
        flag,
        gradient,
        loss,
        rate,
        shard,
        step,
        trend: Math.abs(change) < 0.004 ? 0 : Math.sign(change),
      });
      step += 1;

      if (readings.length > HISTORY * 1.25) {
        readings.splice(0, readings.length - HISTORY);
      }
    },
    latest: () => step - 1,
    oldest: () => readings[0]?.step ?? 0,
    read: (at: number) => readings[at - (readings[0]?.step ?? 0)],
    seed,
  };
};

export type Trainer = ReturnType<typeof createTrainer>;
