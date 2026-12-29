export interface Orb {
  x: number;
  y: number;
  radius: number;
  tone: number;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
}

export interface BlobPose {
  orbs: Orb[];
  sparks: Spark[];
  hole: number;
  rim: number;
  ripple: number;
  time: number;
}

export interface BlobSettings {
  size: number;
  speed: number;
  splash: number;
  sparks: number;
}

export const MAX_ORBS = 16;
export const MAX_SPARKS = 64;

const GATHER = 0.32;
const BURST = 1.15;
const OPEN_AT = GATHER + BURST;
const FULL = 1.95;
const GOLDEN_ANGLE = 2.399;
const TURN = Math.PI * 2;

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
const smooth = (value: number) => value * value * (3 - 2 * value);
const scatter = (index: number) => (Math.abs(Math.sin(index * 127.1 + 11.7)) * 43_758.5) % 1;

const spring = (stiffness: number, damping: number) => {
  let value = 0;
  let speed = 0;

  return {
    kick(amount: number) {
      speed += amount;
    },

    step(target: number, seconds: number) {
      speed += ((target - value) * stiffness - speed * damping) * seconds;
      value += speed * seconds;

      return value;
    },
  };
};

const throwDroplets = (settings: BlobSettings, burst: number) =>
  Array.from({ length: burst > 0 ? Math.round(settings.splash) : 0 }, (_, index) => {
    const angle = index * GOLDEN_ANGLE + 0.6;
    const reach = 0.16 + (1.7 + scatter(index) * 0.8) * (1 - (1 - burst) ** 2.6);
    const girth = (0.055 + scatter(index + 40) * 0.075) * settings.size;

    return {
      radius: girth * smooth(clamp01(burst * 14)) * (1 - burst * 0.45),
      tone: (index % 3) - 1,
      x: Math.cos(angle) * reach,
      y: Math.sin(angle) * reach,
    };
  });

export const createBlobMotion = () => {
  const leanX = spring(90, 11);
  const leanY = spring(90, 11);
  const jolt = spring(150, 8);
  let sparks: Spark[] = [];
  let time = 0;
  let clock = 0;
  let unspent = 0;
  let burstSparked = false;
  let lure = { x: 0, y: 0 };

  const drift = (seconds: number, settings: BlobSettings, bursting: boolean) => {
    for (const spark of sparks) {
      spark.age += seconds;
      spark.x += spark.vx * seconds;
      spark.y += spark.vy * seconds;
      spark.vx *= 1 - seconds * 1.6;
      spark.vy += (0.16 - spark.vy) * seconds * 1.6;
    }

    sparks = sparks.filter(({ age, life }) => age < life);
    unspent += clock === 0 ? seconds * settings.sparks : 0;

    while (unspent >= 1) {
      unspent -= 1;
      const angle = Math.random() * TURN;
      const reach = (0.36 + Math.random() * 0.34) * Math.max(settings.size, 0.8);
      sparks.push({
        age: 0,
        life: 1 + Math.random(),
        size: 0.6 + Math.random() * 0.7,
        vx: 0,
        vy: 0.05,
        x: Math.cos(angle) * reach,
        y: Math.sin(angle) * reach,
      });
    }

    if (bursting && !burstSparked) {
      burstSparked = true;

      for (let index = 0; index < settings.sparks * 5; index += 1) {
        const angle = Math.random() * TURN;
        const speed = 0.8 + Math.random() * 1.8;
        sparks.push({
          age: 0,
          life: 0.5 + Math.random() * 0.7,
          size: 0.7 + Math.random() * 0.9,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          x: Math.cos(angle) * 0.2,
          y: Math.sin(angle) * 0.2,
        });
      }
    } else if (!bursting) {
      burstSparked = false;
    }

    sparks = sparks.slice(-MAX_SPARKS);
  };

  const knead = (settings: BlobSettings, gather: number, swing: number) => {
    const spread = settings.size * (1 - gather) * (1 + swing);
    const breath = Math.sin((time / 4) * TURN);
    const wander = (Math.sin((time / 7) * TURN) + 1) / 2;

    const orbit = (period: number, offset: number, reach: number) => {
      const angle = (time / period) * TURN + offset;

      return { x: Math.cos(angle) * reach * spread, y: Math.sin(angle) * reach * spread };
    };

    return [
      { radius: 0.215 * (1 + breath * 0.09), tone: 0, x: 0, y: 0 },
      { radius: 0.15, tone: 1, ...orbit(-6, 0.4, 0.25) },
      { radius: 0.112, tone: 0, ...orbit(9, 2.1, 0.37) },
      { radius: 0.085 + wander * 0.045, tone: -1, ...orbit(-3.9, 4.2, 0.2 + wander * 0.22) },
    ];
  };

  return {
    advance(seconds: number, open: boolean, settings: BlobSettings) {
      clock = open ? Math.min(clock + seconds, OPEN_AT) : Math.max(clock - seconds * 1.5, 0);
      time += seconds * settings.speed;

      const gather = smooth(clamp01(clock / GATHER));
      const burst = clamp01((clock - GATHER) / BURST);
      const x = leanX.step(lure.x, Math.min(seconds, 0.034));
      const y = leanY.step(lure.y, Math.min(seconds, 0.034));
      const swing = jolt.step(0, Math.min(seconds, 0.034));
      const squeeze = settings.size * (1 + gather * 0.12 + swing * 0.12);
      const opened = 1 - (1 - burst) ** 2.3;
      const hole = burst > 0 ? FULL * opened - 0.2 * (1 - burst) : -1;
      drift(seconds, settings, open && burst > 0);

      const body = knead(settings, gather, swing * 1.5).map((orb) => ({
        ...orb,
        radius: orb.radius * squeeze,
        x: orb.x + x * (1 - gather * 0.8),
        y: orb.y + y * (1 - gather * 0.8),
      }));

      return {
        hole,
        orbs: [...body, ...throwDroplets(settings, burst)].slice(0, MAX_ORBS),
        rim: 0.05 + 0.24 * (1 - burst) ** 1.5,
        ripple:
          0.14 * smooth(clamp01(hole / 0.65)) * Math.sin(Math.min(opened * 1.25, 1) * Math.PI),
        sparks,
        time,
      };
    },

    isOpen: () => clock >= OPEN_AT,
    isClosed: () => clock === 0,

    finish(open: boolean) {
      clock = open ? OPEN_AT : 0;
    },

    lean(nextX: number, nextY: number) {
      const reach = Math.max(Math.hypot(nextX, nextY), 0.0001);
      const pull = Math.min(reach, 0.5) * 0.36;
      lure = { x: (nextX / reach) * pull, y: (nextY / reach) * pull };
    },

    poke() {
      jolt.kick(13);
    },
  };
};
