export type Base = "A" | "C" | "G" | "T";

export interface HelixOptions {
  align: number;
  backFade: number;
  ink: string;
  letterSize: number;
  narrow: boolean;
  paper: string;
  radius: number;
  reach: number;
  spacing: number;
  speed: number;
  still: boolean;
  twist: number;
}

export interface PairReading {
  pair: number;
  left: Base;
  right: Base;
  status: "editing" | "reading";
}

interface Edit {
  from: number;
  heat: number;
  pair: number;
  target: number;
  until: number;
}

interface Spot {
  front: boolean;
  scale: number;
  size: number;
  x: number;
  y: number;
}

interface Rung {
  pair: number;
  shown: number;
  spots: [Spot, Spot];
}

export const PAIRS = 400;

const BASES: Base[] = ["A", "T", "C", "G"];
const NEXT = [2, 3, 1, 0];
const DEPTH = 1000;
const TOP = 0.1;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const wrap = (pair: number) => ((pair % PAIRS) + PAIRS) % PAIRS;

const baseAt = (code: number) => BASES[code] ?? "A";

const mate = (code: number) => (code % 2 === 0 ? code + 1 : code - 1);

export const isBase = (letter: string): letter is Base => BASES.some((base) => base === letter);

const codesOf = (sequence: string) =>
  (sequence.toUpperCase().match(/[ACGT]/gu) ?? []).map((letter) => BASES.join("").indexOf(letter));

export const pairLabel = (pair: number) => String(pair + 1).padStart(4, "0");

export const createHelix = (initial: HelixOptions, sequence: string) => {
  let options = initial;
  let now = 0;
  let width = 0;
  let height = 0;
  let { align } = initial;
  let spin = 0.6;
  let spinSpeed = initial.speed;
  let slide = 0;
  let slideSpeed = 0;
  let slideGoal: number | null = null;
  let calm = 0;
  let edits: Edit[] = [];
  let held = false;
  let selected: { pair: number; side: 0 | 1 } | null = null;
  let ringed = false;
  let pointer: { x: number; y: number } | null = null;
  const codes = new Uint8Array(PAIRS);
  const heat = new Float32Array(PAIRS);
  const glow = new Float32Array(PAIRS);
  const open = new Float32Array(PAIRS);

  const seed = (text: string) => {
    const wanted = codesOf(text);
    const motif = wanted.length > 0 ? wanted : [0, 1, 2, 3];

    for (let pair = 0; pair < PAIRS; pair += 1) {
      codes[pair] = motif[pair % motif.length] ?? 0;
    }
  };

  seed(sequence);

  const radius = () => (options.narrow ? options.radius * 0.54 : options.radius);

  const visibleRungs = () => Math.ceil((height * (1 - TOP)) / (options.spacing * 0.84)) + 2;

  const codeOf = (pair: number, side: 0 | 1) => {
    const code = codes[pair] ?? 0;

    return side === 0 ? code : mate(code);
  };

  const project = (slot: number, side: 0 | 1, pair: number) => {
    const angle = (slot + slide) * options.twist + spin + side * Math.PI;
    const wide = radius() * (1 + (open[pair] ?? 0) * 0.16);
    const scale = DEPTH / (DEPTH + Math.cos(angle) * radius());

    return {
      front: scale > 1,
      scale,
      size: options.letterSize * scale * (1 + (glow[pair] ?? 0) * 0.7),
      x: width * align + Math.sin(angle) * wide * scale,
      y: slot * options.spacing * scale + height * TOP,
    } satisfies Spot;
  };

  const rungs = () => {
    const first = Math.ceil(slide - 1);

    return Array.from({ length: visibleRungs() }, (_, index) => {
      const pair = wrap(first + index);
      const slot = first + index - slide;

      return {
        pair,
        shown: clamp(1 + slot, 0, 1),
        spots: [project(slot, 0, pair), project(slot, 1, pair)],
      } satisfies Rung;
    });
  };

  const pick = (x: number, y: number) => {
    let best: { distance: number; pair: number; side: 0 | 1 } | null = null;

    for (const { pair, shown, spots } of rungs()) {
      const [a, b] = spots;
      const along = clamp((x - a.x) / (b.x - a.x || 1), 0, 1);
      const line = a.y + (b.y - a.y) * along - 4;
      const outside = Math.max(0, Math.min(a.x, b.x) - x, x - Math.max(a.x, b.x));
      const distance = Math.hypot(outside * 0.35, y - line);

      if (shown > 0.6 && distance < 24 && (!best || distance < best.distance)) {
        best = { distance, pair, side: Math.abs(x - a.x) < Math.abs(x - b.x) ? 0 : 1 };
      }
    }

    return best;
  };

  const settle = (edit: Edit) => {
    codes[edit.pair] = edit.target;
    heat[edit.pair] = Math.max(heat[edit.pair] ?? 0, edit.heat);
  };

  const schedule = (edit: Edit) => {
    edits = edits.filter((other) => other.pair !== edit.pair);

    if (options.still) {
      settle(edit);
    } else {
      edits.push(edit);
    }
  };

  const mutate = (pair: number, side: 0 | 1, letter?: Base) => {
    const from = codeOf(pair, side);
    const to = letter === undefined ? (NEXT[from] ?? 0) : BASES.indexOf(letter);
    const target = side === 0 ? to : mate(to);
    const shift = (target - (codes[pair] ?? 0) + 4) % 4;

    if (options.still) {
      heat.fill(0);
    }

    for (let away = -options.reach; away <= options.reach; away += 1) {
      const near = 1 - Math.abs(away) / (options.reach + 1);
      const place = wrap(pair + away);
      const current = codes[place] ?? 0;
      const spreads = away === 0 || (shift !== 0 && Math.random() < near * 0.8);
      const start = now + Math.abs(away) * 0.034;
      schedule({
        from: start,
        heat: away === 0 ? 1 : near * 0.75,
        pair: place,
        target: spreads ? (current + (shift === 0 ? 0 : shift)) % 4 : current,
        until: start + 0.2 + near * 0.16,
      });
    }

    return target;
  };

  const write = (motif: string) => {
    const letters = codesOf(motif);
    const first = Math.round(slide + (visibleRungs() - letters.length) * 0.36);

    if (options.still) {
      heat.fill(0);
    }

    for (const [index, target] of letters.entries()) {
      const start = now + index * 0.06;
      schedule({ from: start, heat: 1, pair: wrap(first + index), target, until: start + 0.32 });
    }
  };

  const select = (pair: number | null, side: 0 | 1 = 0, ring = false) => {
    selected = pair === null ? null : { pair: wrap(pair), side };
    ringed = ring && pair !== null;
  };

  const reveal = (pair: number) => {
    const count = visibleRungs();
    const slot = wrap(pair - Math.round(slide));
    const margin = 6;

    if (slot > count - margin - 4 || slot < margin) {
      const ahead = slot > PAIRS / 2 ? slot - PAIRS : slot;
      slideGoal =
        Math.round(slide) + (ahead < margin ? ahead - margin : ahead - count + margin + 4);

      if (options.still) {
        slide = slideGoal;
        slideGoal = null;
      }
    }
  };

  const reading = () => {
    if (!selected) {
      return null;
    }

    const { pair } = selected;
    const busy = edits.some((edit) => edit.pair === pair);

    return {
      left: baseAt(codeOf(pair, 0)),
      pair,
      right: baseAt(codeOf(pair, 1)),
      status: busy ? "editing" : "reading",
    } satisfies PairReading;
  };

  const drag = (dx: number, dy: number) => {
    spin -= dx / radius();
    slide -= dy / options.spacing;
    slideGoal = null;
  };

  const grab = () => {
    held = true;
    spinSpeed = 0;
    slideSpeed = 0;
    slideGoal = null;
  };

  const release = (vx: number, vy: number) => {
    held = false;
    spinSpeed = options.still ? 0 : clamp(-vx / radius(), -16, 16);
    slideSpeed = options.still ? 0 : clamp(-vy / options.spacing, -70, 70);
  };

  const kick = (speed: number) => {
    if (!options.still) {
      spinSpeed += speed;
    }
  };

  const scrollBy = (pixels: number) => {
    slide += pixels / options.spacing;
  };

  const point = (at: { x: number; y: number } | null) => {
    pointer = at;
  };

  const overHelix = (x: number) => Math.abs(x - width * align) < radius() * 1.16 + 28;

  const centerPair = () => wrap(Math.round(slide + visibleRungs() * (0.2 + Math.random() * 0.4)));

  const stepEdits = (dt: number) => {
    for (const edit of edits) {
      if (now >= edit.until) {
        settle(edit);
      } else if (now >= edit.from) {
        const through = (now - edit.from) / (edit.until - edit.from);
        heat[edit.pair] = Math.max(heat[edit.pair] ?? 0, edit.heat * Math.min(1, through * 3));
        open[edit.pair] = Math.max(open[edit.pair] ?? 0, Math.sin(through * Math.PI) * edit.heat);
      }
    }

    edits = edits.filter((edit) => now < edit.until);

    for (let pair = 0; pair < PAIRS; pair += 1) {
      const warm = heat[pair] ?? 0;
      heat[pair] = warm < 0.02 ? 0 : warm * Math.exp(-dt * (warm > 0.8 ? 0.12 : 2.6));
      open[pair] = (open[pair] ?? 0) * Math.exp(-dt * 9);
    }
  };

  const stepGlow = (dt: number) => {
    const ease = options.still ? 1 : 1 - Math.exp(-dt * 16);

    for (let pair = 0; pair < PAIRS; pair += 1) {
      const gap = selected ? Math.abs(pair - selected.pair) : PAIRS;
      const away = Math.min(gap, PAIRS - gap);
      const goal = !selected || away > 3 ? 0 : ([1, 0.42, 0.18, 0.06][away] ?? 0);
      glow[pair] = (glow[pair] ?? 0) + (goal - (glow[pair] ?? 0)) * ease;
    }
  };

  const step = (dt: number) => {
    now += dt;

    if (options.still) {
      ({ align } = options);
    } else {
      align += (options.align - align) * (1 - Math.exp(-dt * 5.5));
      calm += ((selected && !held ? 1 : 0) - calm) * (1 - Math.exp(-dt * 6));

      if (!held) {
        const cruise = options.speed * (1 - calm * 0.9);
        spinSpeed += (cruise - spinSpeed) * (1 - Math.exp(-dt * 1.7));
        spin += spinSpeed * dt;
        slideSpeed *= Math.exp(-dt * 2.6);
        slide += slideSpeed * dt;
      }

      if (slideGoal !== null) {
        slide += (slideGoal - slide) * (1 - Math.exp(-dt * 9));
        slideGoal = Math.abs(slideGoal - slide) < 0.01 ? null : slideGoal;
      }

      stepEdits(dt);
    }

    if (pointer && !held) {
      const found = pick(pointer.x, pointer.y);
      select(found?.pair ?? null, found?.side ?? 0);
    }

    stepGlow(dt);
  };

  const scrambled = (pair: number, side: 0 | 1) => {
    const edit = edits.find((item) => item.pair === pair);

    if (!edit || now < edit.from || edit.heat < 0.12) {
      return codeOf(pair, side);
    }

    const code = Math.floor(now * 26 + pair * 7) % 4;

    return side === 0 ? code : mate(code);
  };

  const drawLetter = (
    context: CanvasRenderingContext2D,
    rung: Rung,
    side: 0 | 1,
    family: string,
  ) => {
    const spot = rung.spots[side];
    const warm = heat[rung.pair] ?? 0;
    const lit = glow[rung.pair] ?? 0;
    const strength = spot.front ? 1 : options.backFade + (1 - options.backFade) * lit * 0.7;
    context.globalAlpha = strength * rung.shown;
    context.font = `bold ${spot.size}px ${family}`;
    const inverted = warm > 0.3;

    if (inverted) {
      const box = spot.size * (1.06 + warm * 0.3);
      context.fillStyle = options.ink;
      context.fillRect(spot.x - box / 2, spot.y - spot.size * 0.36 - box / 2, box, box);
      context.globalAlpha = rung.shown;
    }

    context.fillStyle = inverted ? options.paper : options.ink;
    context.fillText(baseAt(scrambled(rung.pair, side)), spot.x, spot.y);
  };

  const drawRung = (context: CanvasRenderingContext2D, { pair, shown, spots }: Rung) => {
    const [a, b] = spots;
    const lit = Math.max(glow[pair] ?? 0, (heat[pair] ?? 0) * 0.8);
    const gap = (open[pair] ?? 0) * 0.42;
    context.globalAlpha = (0.15 + lit * lit * 0.85) * shown;
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(a.x + (b.x - a.x) * (0.5 - gap), a.y + (b.y - a.y) * (0.5 - gap));
    context.moveTo(a.x + (b.x - a.x) * (0.5 + gap), a.y + (b.y - a.y) * (0.5 + gap));
    context.lineTo(b.x, b.y);
    context.stroke();
  };

  const drawTag = (context: CanvasRenderingContext2D, rung: Rung, family: string) => {
    const [a, b] = rung.spots;
    const right = a.x > b.x ? a : b;
    const left = a.x > b.x ? b : a;
    context.globalAlpha = glow[rung.pair] ?? 0;
    context.fillStyle = options.ink;
    context.font = `500 11px ${family}`;
    context.textAlign = "left";
    context.fillText(pairLabel(rung.pair), right.x + right.size + 8, right.y - 1);
    context.textAlign = "center";

    if (ringed) {
      const pad = 8;
      const top = Math.min(a.y, b.y) - Math.max(a.size, b.size) - pad / 2;
      context.globalAlpha = 1;
      context.lineWidth = 2;
      context.strokeRect(
        left.x - left.size / 2 - pad,
        top,
        right.x - left.x + (left.size + right.size) / 2 + pad * 2,
        Math.max(a.y, b.y) - top + pad,
      );
    }
  };

  const draw = (context: CanvasRenderingContext2D, scale: number, family: string) => {
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    context.textAlign = "center";
    context.lineWidth = 1;
    context.strokeStyle = options.ink;
    const shown = rungs();

    for (const rung of shown) {
      drawRung(context, rung);
    }

    for (const front of [false, true]) {
      for (const rung of shown) {
        for (const side of [0, 1] as const) {
          if (rung.spots[side].front === front) {
            drawLetter(context, rung, side, family);
          }
        }
      }
    }

    const tagged = shown.find((rung) => rung.pair === selected?.pair);

    if (tagged) {
      drawTag(context, tagged, family);
    }

    context.globalAlpha = 1;
  };

  return {
    centerPair,
    drag,
    draw,
    grab,
    kick,
    mutate,
    overHelix,
    pick,
    point,
    reading,
    release,
    reveal,
    scrollBy,
    seed,
    select,
    setOptions: (next: HelixOptions) => {
      options = next;
    },
    resize: (nextWidth: number, nextHeight: number) => {
      width = nextWidth;
      height = nextHeight;
    },
    step,
    write,
  };
};

export type Helix = ReturnType<typeof createHelix>;
