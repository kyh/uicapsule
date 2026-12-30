export interface FieldSettings {
  background: string;
  drift: boolean;
  gap: number;
  hidden: boolean;
  ink: string;
  reduced: boolean;
  relief: number;
  rise: number;
  ripple: number;
  sway: number;
  weave: number;
  weight: number;
}

export interface FieldLayout {
  columns: number;
  rows: number;
  seed: number;
  size: number;
  steps: number;
}

export interface Plot {
  height: number;
  width: number;
  x: number;
  y: number;
}

interface Spring {
  speed: number;
  value: number;
}

interface Ziggurat extends Plot {
  bearing: number;
  curve: Float32Array;
  drop: number;
  hover: Spring;
  lag: number;
  levels: Spring[];
  pitch: Spring;
  raised: boolean;
  raisedFor: number;
  sheared: number;
  slope: number;
  wander: number;
  wanderPitch: number;
  yaw: Spring;
}

interface Turn {
  pitch: number;
  yaw: number;
}

const CURVE = 256;
const SAMPLE = 1.8;
const PITCH = 1.08;
const LOWEST = 0.5;
const HIGHEST = 1.46;
const TOUR_AFTER = 2.6;
const TOUR_EVERY = 3.2;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

const randomizer = (seed: number) => {
  let state = (Math.round(seed) * 48_271 + 11) % 2_147_483_647;

  return () => {
    state = (state * 16_807) % 2_147_483_647;

    return state / 2_147_483_647;
  };
};

const pull = (
  spring: Spring,
  target: number,
  stiffness: number,
  ratio: number,
  seconds: number,
) => {
  spring.speed +=
    ((target - spring.value) * stiffness - spring.speed * 2 * ratio * Math.sqrt(stiffness)) *
    seconds;
  spring.value += spring.speed * seconds;
};

const riser = (sharpness: number) =>
  Float32Array.from({ length: CURVE + 1 }, (_, index) => {
    const along = index / CURVE;

    return along ** sharpness * (1 - (1 - along) ** sharpness);
  });

const upright = (layout: FieldLayout, width: number, height: number) =>
  width < height && layout.columns > layout.rows
    ? { ...layout, columns: layout.rows, rows: layout.columns }
    : layout;

const survey = (layout: FieldLayout, width: number, height: number) => {
  const { columns, rows, seed, size, steps } = upright(layout, width, height);
  const random = randomizer(seed);
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  const across = Math.min(cellWidth, cellHeight * 1.05) * size;
  const down = Math.min(cellHeight * 1.02, cellWidth * 1.25) * size;

  return Array.from({ length: columns * rows }, (_, index) => {
    const ziggurat: Ziggurat = {
      bearing: (random() - 0.5) * 0.76,
      curve: riser(5 + random() * 11),
      drop: (0.17 + random() * 0.1) * across,
      height: (0.56 + random() * 0.24) * down,
      hover: { speed: 0, value: 0 },
      lag: random(),
      levels: Array.from({ length: steps }, () => ({ speed: 0, value: 1 })),
      pitch: { speed: 0, value: PITCH },
      raised: false,
      raisedFor: 9,
      sheared: (random() - 0.5) * 0.44,
      slope: 0,
      wander: 0,
      wanderPitch: 0,
      width: (0.52 + random() * 0.24) * across,
      x: ((index % columns) + 0.5) * cellWidth,
      y: (Math.floor(index / columns) + 0.5) * cellHeight + cellHeight * 0.06,
      yaw: { speed: 0, value: 0 },
    };

    ziggurat.yaw.value = ziggurat.bearing;

    return ziggurat;
  });
};

const reachable = (offset: number, slope: number) => {
  if (Math.abs(slope) < 1e-6) {
    return Math.abs(offset) < 1 ? [-1e6, 1e6] : [1, -1];
  }

  const one = (-1 - offset) / slope;
  const two = (1 - offset) / slope;

  return [Math.min(one, two), Math.max(one, two)];
};

const weaveGround = (
  canvas: HTMLCanvasElement,
  scale: number,
  { background, gap, ink, weave, weight }: FieldSettings,
) => {
  const pen = canvas.getContext("2d");

  if (!pen) {
    return;
  }

  const width = canvas.width / scale;
  const height = canvas.height / scale;
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  pen.fillStyle = background;
  pen.fillRect(0, 0, width, height);
  pen.strokeStyle = ink;
  pen.lineWidth = weight * gap;
  pen.beginPath();

  for (let y = 0; y <= height; y += gap) {
    pen.moveTo(0, y);
    pen.lineTo(width, y);
  }

  pen.stroke();
  pen.globalAlpha = weave;
  pen.lineWidth = weight * gap * 0.8;
  pen.beginPath();

  for (let x = 0; x <= width; x += gap * 3) {
    pen.moveTo(x, 0);
    pen.lineTo(x, height);
  }

  pen.stroke();
  pen.globalAlpha = 1;
};

const raiseThreads = (
  pen: CanvasRenderingContext2D,
  ziggurat: Ziggurat,
  { background, gap, hidden, ink, relief, rise, ripple, weave, weight }: FieldSettings,
  clock: number,
) => {
  const { curve, levels, sheared, x: middle, y: ground } = ziggurat;
  const cos = Math.cos(ziggurat.yaw.value);
  const sin = Math.sin(ziggurat.yaw.value);
  const flat = Math.sin(ziggurat.pitch.value);
  const steps = levels.length;
  const halfWidth = ziggurat.width / 2;
  const halfHeight = ziggurat.height / 2;
  const stand = Math.cos(ziggurat.pitch.value) / Math.cos(PITCH);
  const tread = ((ziggurat.drop * relief) / steps) * stand * (1 + ziggurat.hover.value * 0.14);
  const tall = levels.map(({ value }) => tread * (1 + (value - 1) * (rise - 1)));
  const total = tall.reduce((sum, height) => sum + height, 0) * (1 + ripple * 0.1);
  const fit = Math.min(1, Math.max(10, ground - 12) / Math.max(1, total));
  const treads = tall.map((height) => height * fit);

  const tops = treads.map((_, index) =>
    treads.slice(index).reduce((sum, height) => sum + height, 0),
  );

  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([across = 0, down = 0]) => {
    const localX = across * halfWidth;
    const localY = down * halfHeight - sheared * localX;

    return { x: localX * cos - localY * sin, y: (localX * sin + localY * cos) * flat };
  });

  const altitude = (dx: number, dy: number, swell: number) => {
    const localX = dx * cos + (dy / flat) * sin;
    const localY = -dx * sin + (dy / flat) * cos + sheared * localX;
    const reach = Math.max(Math.abs(localX) / halfWidth, Math.abs(localY) / halfHeight) * steps;

    if (reach >= steps) {
      return 0;
    }

    const ring = Math.floor(reach);
    const along = reach - ring;
    const notch = Math.floor(along * CURVE);

    const height =
      (tops[ring] ?? 0) -
      (treads[ring] ?? 0) * mix(curve[notch] ?? 0, curve[notch + 1] ?? 1, along * CURVE - notch);

    const wave = Math.sin((middle + dx) * 0.02 + clock * 3) * 15 + swell;

    return height + wave * (Math.min(height, 70) / 100) * ripple;
  };

  pen.fillStyle = background;
  pen.strokeStyle = ink;
  pen.lineJoin = "bevel";
  pen.beginPath();

  for (const corner of corners) {
    pen.lineTo(middle + corner.x, ground + corner.y);
  }

  pen.fill();

  const top = Math.min(...corners.map((corner) => corner.y));
  const bottom = Math.max(...corners.map((corner) => corner.y));
  const first = Math.ceil((ground + top) / gap);
  const last = Math.floor((ground + bottom) / gap);
  const warp = gap * 3;
  const fine = weight * gap * 0.8;

  for (let thread = first; thread <= last; thread += 1) {
    const dy = thread * gap - ground;
    const shift = dy / flat;

    const [leftA = 0, rightA = 0] = reachable((shift * sin) / halfWidth, cos / halfWidth);

    const [leftB = 0, rightB = 0] = reachable(
      (shift * (cos + sheared * sin)) / halfHeight,
      (sheared * cos - sin) / halfHeight,
    );

    const left = Math.max(leftA, leftB);
    const right = Math.min(rightA, rightB);

    if (right <= left) {
      continue;
    }

    const base = ground + dy;
    const swell = Math.sin(base * 0.016 - clock * 2.4) * 9;

    pen.beginPath();
    pen.moveTo(middle + left - 0.5, base);

    for (let dx = left; dx < right; dx += SAMPLE) {
      pen.lineTo(middle + dx, base - altitude(dx, dy, swell));
    }

    pen.lineTo(middle + right, base);
    pen.lineTo(middle + right + 0.5, base);

    if (hidden) {
      pen.fillStyle = background;
      pen.fill();
    }

    pen.lineWidth = weight * gap;
    pen.stroke();

    if (weave > 0) {
      pen.globalAlpha = weave;
      pen.beginPath();

      for (let x = Math.ceil((middle + left) / warp) * warp; x < middle + right; x += warp) {
        const near = base - altitude(x - middle, dy, swell);
        const far = base - gap - altitude(x - middle, dy - gap, swell);

        if (Math.abs(near - far) < gap * 2.5) {
          pen.rect(x - fine / 2, far, fine, near - far);
        }
      }

      pen.fillStyle = ink;
      pen.fill();
      pen.globalAlpha = 1;
    }
  }
};

export const createField = (
  canvas: HTMLCanvasElement,
  read: () => FieldSettings,
  onRaise: (index: number, raised: boolean) => void,
) => {
  const cloth = document.createElement("canvas");
  const pen = canvas.getContext("2d");
  const turn: Turn = { pitch: 0, yaw: 0 };
  const fling: Turn = { pitch: 0, yaw: 0 };
  let ziggurats: Ziggurat[] = [];
  let woven = "";
  let scale = 1;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let idle = 0;
  let toured = 0;
  let tours = 0;
  let ticks = 0;
  let drawn: FieldSettings | null = null;
  let held = false;
  let hovered = -1;
  let from = { x: 0, y: 0 };

  const draw = () => {
    if (!pen || canvas.width === 0) {
      return;
    }

    const settings = read();
    drawn = settings;

    const key = [
      canvas.width,
      canvas.height,
      settings.background,
      settings.gap,
      settings.ink,
      settings.weave,
      settings.weight,
    ].join("|");

    if (key !== woven) {
      woven = key;
      cloth.width = canvas.width;
      cloth.height = canvas.height;
      weaveGround(cloth, scale, settings);
    }

    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.drawImage(cloth, 0, 0);
    pen.setTransform(scale, 0, 0, scale, 0, 0);

    for (const ziggurat of ziggurats) {
      raiseThreads(pen, ziggurat, settings, clock);
    }
  };

  const setRaised = (index: number, raised: boolean) => {
    const ziggurat = ziggurats[index];

    if (ziggurat && ziggurat.raised !== raised) {
      ziggurat.raised = raised;
      ziggurat.raisedFor = 0;
      onRaise(index, raised);
    }
  };

  const tour = (seconds: number) => {
    idle = held ? 0 : idle + seconds;

    if (idle < TOUR_AFTER || ziggurats.length === 0) {
      toured = TOUR_EVERY;

      return;
    }

    toured += seconds;

    if (toured < TOUR_EVERY) {
      return;
    }

    toured = 0;
    tours += 1;

    for (const [index, ziggurat] of ziggurats.entries()) {
      const phase = tours * 2.4 + index * 1.7;
      ziggurat.wander = Math.sin(phase) * 0.62;
      ziggurat.wanderPitch = Math.cos(phase * 1.3) * 0.14;
      setRaised(index, false);
    }

    if (tours % 2 === 1) {
      setRaised((tours * 2 + 2) % ziggurats.length, true);
    }
  };

  const step = (seconds: number) => {
    const { drift, reduced, sway } = read();

    if (drift && !reduced) {
      tour(seconds);
    }

    if (!held) {
      turn.yaw += fling.yaw * seconds;
      turn.pitch += fling.pitch * seconds;
      fling.yaw *= Math.exp(-seconds * 3.4);
      fling.pitch *= Math.exp(-seconds * 6);
    }

    turn.pitch = clamp(turn.pitch, LOWEST - PITCH, HIGHEST - PITCH);

    for (const [index, ziggurat] of ziggurats.entries()) {
      const { levels, raised } = ziggurat;
      const yaw = ziggurat.bearing + ziggurat.wander + turn.yaw;
      const pitch = clamp(PITCH + ziggurat.wanderPitch + turn.pitch, LOWEST, HIGHEST);
      const looseness = sway * (0.35 + ziggurat.lag * 0.4 + ziggurat.slope * 0.75);
      const stiffness = reduced ? 900 : 190 / (1 + looseness * 7);
      const ratio = reduced ? 1 : mix(1, 0.34, clamp(sway * 0.62, 0, 1));
      pull(ziggurat.yaw, yaw, stiffness, ratio, seconds);
      pull(ziggurat.pitch, pitch, stiffness, Math.max(ratio, 0.6), seconds);
      pull(ziggurat.hover, index === hovered && !held ? 1 : 0, 260, 0.7, seconds);
      ziggurat.raisedFor += seconds;

      for (const [ring, level] of levels.entries()) {
        const turnOf = raised ? levels.length - 1 - ring : ring;
        const due = reduced || ziggurat.raisedFor > turnOf * 0.055;

        if (due) {
          pull(level, raised ? 2 : 1, reduced ? 900 : 150, reduced ? 1 : 0.52, seconds);
        } else {
          pull(level, clamp(Math.round(level.value), 1, 2), 150, 0.8, seconds);
        }
      }
    }
  };

  const advance = (now: number) => {
    frame = requestAnimationFrame(advance);
    const seconds = Math.min(0.05, last === 0 ? 0 : (now - last) / 1000);
    last = now;

    if (!read().reduced) {
      clock += seconds;
    }

    const slices = Math.max(1, Math.ceil(seconds / 0.008));

    for (let slice = 0; slice < slices; slice += 1) {
      step(seconds / slices);
    }

    ticks += 1;

    const calm = ziggurats.every(
      ({ hover, levels, pitch, yaw }) =>
        Math.abs(yaw.speed) + Math.abs(pitch.speed) + Math.abs(hover.speed) < 0.01 &&
        levels.every(({ speed }) => Math.abs(speed) < 0.01),
    );

    if (!calm || drawn !== read() || (!read().reduced && ticks % 2 === 0)) {
      draw();
    }
  };

  return {
    drag: (dx: number, dy: number, seconds: number) => {
      const yaw = -dx * 0.0062;
      const pitch = dy * 0.0042;
      turn.yaw += yaw;
      turn.pitch += pitch;
      const pace = Math.max(seconds, 0.008);
      fling.yaw = mix(fling.yaw, clamp(yaw / pace, -9, 9), 0.4);
      fling.pitch = mix(fling.pitch, clamp(pitch / pace, -4, 4), 0.4);
    },
    grab: (x: number, y: number) => {
      held = true;
      idle = 0;
      fling.yaw = 0;
      fling.pitch = 0;
      from = { x, y };
      const farthest = Math.hypot(canvas.clientWidth, canvas.clientHeight);

      for (const ziggurat of ziggurats) {
        ziggurat.slope = Math.hypot(ziggurat.x - from.x, ziggurat.y - from.y) / farthest;
      }
    },
    hover: (index: number) => {
      hovered = index;
      idle = 0;
    },
    layOut: (layout: FieldLayout) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      scale = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const before = ziggurats;
      ziggurats = survey(layout, width, height);

      for (const [index, ziggurat] of ziggurats.entries()) {
        const old = before[index];
        ziggurat.raised = old?.raised ?? false;
        ziggurat.yaw.value += turn.yaw;
        ziggurat.pitch.value += turn.pitch;

        for (const level of ziggurat.levels) {
          level.value = ziggurat.raised ? 2 : 1;
        }
      }

      draw();

      return ziggurats.map((ziggurat) => ({
        height: ziggurat.height,
        width: ziggurat.width,
        x: ziggurat.x,
        y: ziggurat.y,
      }));
    },
    nudge: (yaw: number, pitch: number) => {
      idle = 0;
      turn.yaw += yaw;
      turn.pitch += pitch;
    },
    release: (still: boolean) => {
      held = false;
      idle = 0;

      if (still) {
        fling.yaw = 0;
        fling.pitch = 0;
      }
    },
    setRaised: (index: number, raised: boolean) => {
      idle = 0;
      setRaised(index, raised);
    },
    start: () => {
      frame = requestAnimationFrame(advance);
    },
    stop: () => {
      cancelAnimationFrame(frame);
    },
  };
};

export type Field = ReturnType<typeof createField>;
