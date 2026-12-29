import { FLAME_ROW, PAGE_ROWS, WICK_ROW } from "./cake-art";
import type { CakeArt } from "./cake-art";

export interface PrinterSettings {
  autoBlow: number;
  reduced: boolean;
  resistance: number;
  speed: number;
}

export interface PrinterNodes {
  carriage: HTMLElement;
  flames: HTMLElement;
  head: HTMLElement;
  ink: HTMLElement;
  lastFlames: HTMLElement;
  lastInk: HTMLElement;
  paper: HTMLElement;
}

export type PrinterEvent =
  | { type: "candle"; index: number; lit: boolean }
  | { type: "layer"; layer: number }
  | { type: "printed" }
  | { type: "printing" };

interface Flame {
  heat: number;
  lean: number;
  lit: boolean;
  outFor: number;
  pull: number;
  seed: number;
}

interface Speck {
  age: number;
  column: number;
  drift: number;
  kind: "smoke" | "wind";
  life: number;
  rise: number;
  row: number;
}

interface Point {
  column: number;
  row: number;
}

export const ROW_EM = 1.1;

const TICK = 0.085;
const LINE_FEED = 0.028;
const BLANK_FEED = 0.012;
const AFTERMATH = 2.8;
const SMOKING = 2.1;
const TIPS = [")", "(", ")", "'", "(", "}", ")", "{"];
const BODIES = ["( )", "(.)", "( )", "{ }", "(')", "( )", "(,)", "( )"];
const SMOKE = ["S", "s", "(", "~", ")", "'", "."];
const WIND = ["=", "~", "-", "-"];
const DRAUGHT_SPEED = 150;

const toward = (value: number, target: number, amount: number) =>
  value < target ? Math.min(target, value + amount) : Math.max(target, value - amount);

const newFlame = (seed: number) => ({
  heat: 1,
  lean: 0,
  lit: true,
  outFor: 0,
  pull: 0,
  seed: seed * 3 + 1,
});

const place = (line: string, column: number, text: string) =>
  column < 0 || column + text.length > line.length
    ? line
    : line.slice(0, column) + text + line.slice(column + text.length);

const flameRows = (flame: Flame, tick: number) => {
  const beat = tick + flame.seed;

  if (!flame.lit) {
    return [];
  }

  if (flame.heat < 0.34) {
    return [{ offset: Math.round(flame.lean), row: 2, text: beat % 2 === 0 ? "." : "," }];
  }

  const base = { offset: -1, row: 2, text: "/_\\" };

  if (flame.heat < 0.68) {
    return [base, { offset: Math.round(flame.lean), row: 1, text: beat % 2 === 0 ? "," : "'" }];
  }

  const bent = Math.abs(flame.lean) > 0.75;

  return [
    base,
    {
      offset: Math.round(flame.lean) - 1,
      row: 1,
      text: BODIES[Math.floor(beat / 2) % BODIES.length] ?? "( )",
    },
    {
      offset: Math.round(flame.lean * 2),
      row: 0,
      text: bent ? "~" : (TIPS[beat % TIPS.length] ?? ")"),
    },
  ];
};

const paint = (layer: HTMLElement, index: number, text: string) => {
  const line = layer.children[index];

  if (line && line.textContent !== text) {
    line.textContent = text;
  }
};

export const createPrinter = (
  nodes: PrinterNodes,
  read: () => PrinterSettings,
  emit: (event: PrinterEvent) => void,
  initial: CakeArt,
) => {
  let art = initial;
  let flames: Flame[] = art.candles.map((_, index) => newFlame(index));
  let specks: Speck[] = [];
  let printing = true;
  let row = 0;
  let feed = 0;
  let head = 0;
  let seeking = true;
  let clock = 0;
  let ticks = 0;
  let idle = 0;
  let aftermath = 0;
  let draught = -1;
  let frame = 0;
  let last = 0;

  const reveal = (text: string, index: number) => {
    if (!printing || index < row) {
      return text;
    }

    if (index > row || seeking) {
      return "";
    }

    const cut = Math.max(0, Math.floor(head));

    return index % 2 === 0 ? text.slice(0, cut) : " ".repeat(cut) + text.slice(cut);
  };

  const compose = () => {
    const size = WICK_ROW + 1;
    const ink = art.rows.slice(0, size);
    const fire = Array.from({ length: size }, () => " ".repeat(art.columns));

    for (const [index, flame] of flames.entries()) {
      const column = art.candles[index] ?? 0;

      for (const { offset, row: at, text } of flameRows(flame, printing ? 0 : ticks)) {
        const line = FLAME_ROW + at;
        fire[line] = place(fire[line] ?? "", column + offset, text);
      }

      if (!flame.lit && flame.outFor < 1.1 && !read().reduced) {
        ink[WICK_ROW] = place(ink[WICK_ROW] ?? "", column, flame.outFor < 0.6 ? "*" : ".");
      }
    }

    for (const speck of read().reduced ? [] : specks) {
      const line = Math.round(speck.row);
      const column = Math.round(speck.column);
      const glyphs = speck.kind === "smoke" ? SMOKE : WIND;
      const glyph = glyphs[Math.floor((speck.age / speck.life) * glyphs.length)] ?? ".";

      if (ink[line]?.[column] === " " && fire[line]?.[column] === " ") {
        ink[line] = place(ink[line] ?? "", column, glyph);
      }
    }

    return { fire, ink };
  };

  const draw = () => {
    const live = compose();

    for (let index = 0; index < PAGE_ROWS; index += 1) {
      paint(nodes.ink, index, reveal(live.ink[index] ?? art.rows[index] ?? "", index).trimEnd());

      if (index <= WICK_ROW) {
        paint(nodes.flames, index, reveal(live.fire[index] ?? "", index).trimEnd());
      }
    }
  };

  const move = () => {
    nodes.paper.style.transform = `translate3d(0, ${-(PAGE_ROWS + feed) * ROW_EM}em, 0)`;
    nodes.head.style.transform = `translate3d(${Math.floor(head)}ch, 0, 0)`;
    nodes.carriage.style.transform = `translate3d(${head}ch, 0, 0)`;
  };

  const finish = () => {
    printing = false;
    row = PAGE_ROWS;
    feed = PAGE_ROWS;
    idle = 0;
    aftermath = 0;
    draught = -1;
    emit({ type: "printed" });
  };

  const nextSheet = () => {
    for (let index = 0; index < PAGE_ROWS; index += 1) {
      paint(nodes.lastInk, index, art.rows[index]?.trimEnd() ?? "");
      paint(nodes.lastFlames, index, nodes.flames.children[index]?.textContent ?? "");
    }

    flames = art.candles.map((_, index) => newFlame(index));
    specks = [];
    printing = true;
    row = 0;
    feed = 0;
    seeking = true;
    emit({ type: "printing" });

    if (read().reduced) {
      finish();
    }

    draw();
    move();
  };

  const print = (seconds: number) => {
    let left = seconds;

    while (left > 0 && row < PAGE_ROWS) {
      const extent = art.extents[row] ?? null;
      const wait = extent ? LINE_FEED : BLANK_FEED;

      if (feed < row + 1) {
        const spent = Math.min(left, (row + 1 - feed) * wait);
        feed = Math.min(row + 1, feed + spent / wait);
        left -= Math.max(spent, 0.0001);
      } else if (extent) {
        const forward = row % 2 === 0;
        const start = forward ? extent[0] : extent[1] + 1;
        const end = forward ? extent[1] + 1 : extent[0];
        const target = seeking ? start : end;
        const pace = Math.max(60, read().speed) * (seeking ? 4 : 1);
        const spent = Math.min(left, Math.abs(target - head) / pace);
        head = toward(head, target, spent * pace + 0.0001);
        left -= Math.max(spent, 0.0001);

        if (head === target) {
          if (seeking) {
            seeking = false;
          } else {
            row += 1;
            seeking = true;

            if (row % 8 === 0) {
              emit({ layer: Math.floor(row / 8), type: "layer" });
            }
          }
        }
      } else {
        row += 1;
      }
    }

    if (row >= PAGE_ROWS) {
      finish();
    }
  };

  const setCandle = (index: number, lit: boolean) => {
    const flame = flames[index];

    if (!flame || printing || flame.lit === lit) {
      return;
    }

    const relit = read().reduced ? 1 : 0.4;
    flame.lit = lit;
    flame.heat = lit ? relit : 0;
    flame.outFor = 0;
    emit({ index, lit, type: "candle" });
  };

  const push = (index: number, direction: number, strength: number) => {
    const flame = flames[index];

    if (flame?.lit !== true) {
      return;
    }

    flame.pull = direction * Math.min(1.5, 0.5 + strength);
    flame.heat -= strength / Math.max(0.1, read().resistance);

    if (flame.heat <= 0) {
      setCandle(index, false);
    }
  };

  const gust = (from: Point, to: Point, seconds: number) => {
    if (printing || read().reduced) {
      return;
    }

    const travel = to.column - from.column;
    const speed = Math.abs(travel) / Math.max(seconds, 0.004);

    if (travel === 0 || to.row > WICK_ROW + 5 || to.row < FLAME_ROW - 6) {
      return;
    }

    const direction = Math.sign(travel);
    const low = Math.min(from.column, to.column) - 1;
    const high = Math.max(from.column, to.column) + 1;
    const strength = Math.min(1.1, speed / 95);

    for (const [index, column] of art.candles.entries()) {
      if (column >= low && column <= high) {
        push(index, direction, strength);
      }
    }

    if (strength > 0.18) {
      const count = Math.min(5, 1 + Math.floor(Math.abs(travel) / 5));

      for (let index = 0; index < count; index += 1) {
        specks.push({
          age: 0,
          column: from.column + (travel * index) / count,
          drift: direction * (18 + strength * 26),
          kind: "wind",
          life: 0.32 + (index % 3) * 0.1,
          rise: 0,
          row: to.row + ((ticks + index * 2) % 4) - 1.5,
        });
      }
    }

    specks = specks.slice(-220);
  };

  const breathe = (strength: number, seconds: number) => {
    if (printing || strength < 0.15) {
      return;
    }

    idle = 0;
    draught = -1;

    for (const index of flames.keys()) {
      push(index, 1, strength * seconds * (4 + ((index * 7) % 5) * 0.8));
    }

    if (specks.length < 90) {
      specks.push({
        age: 0,
        column: ((ticks * 13) % art.columns) - 4,
        drift: 50,
        kind: "wind",
        life: 0.5,
        rise: 0,
        row: FLAME_ROW - 1 + ((ticks * 5) % 5),
      });
    }
  };

  const burn = (seconds: number) => {
    for (const [index, flame] of flames.entries()) {
      flame.outFor += seconds;
      flame.pull *= Math.exp(-seconds * 5);
      flame.lean += (flame.pull - flame.lean) * Math.min(1, seconds * 16);

      if (flame.lit) {
        flame.heat = Math.min(1, flame.heat + seconds * 0.55);
      } else if (flame.outFor < SMOKING) {
        const column = art.candles[index] ?? 0;

        const crowded = specks.some(
          (speck) =>
            speck.kind === "smoke" && speck.age < 0.12 && Math.abs(speck.column - column) < 3,
        );

        if (!crowded) {
          specks.push({
            age: 0,
            column,
            drift: flame.pull * 6 + Math.sin(clock * 3.1 + index) * 1.6,
            kind: "smoke",
            life: 1.5 + ((ticks + index) % 4) * 0.2,
            rise: 8.5,
            row: WICK_ROW - 1,
          });
        }
      }
    }

    for (const speck of specks) {
      speck.age += seconds;
      speck.row -= speck.rise * seconds;
      speck.rise *= Math.exp(-seconds * 0.35);
      speck.column += speck.drift * seconds;

      if (speck.kind === "smoke") {
        speck.column += Math.sin(speck.age * 6 + speck.life * 9) * seconds * 5;
      }
    }

    specks = specks.filter((speck) => speck.age < speck.life && speck.row > -0.5);
  };

  const wait = (seconds: number) => {
    const { autoBlow, reduced, resistance } = read();

    if (flames.every((flame) => !flame.lit)) {
      aftermath += seconds;

      if (aftermath > AFTERMATH) {
        nextSheet();
      }

      return;
    }

    aftermath = 0;
    idle += seconds;

    if (draught >= 0) {
      const next = draught + DRAUGHT_SPEED * seconds;
      gust({ column: draught, row: FLAME_ROW + 1 }, { column: next, row: FLAME_ROW + 1 }, seconds);

      for (const [index, column] of art.candles.entries()) {
        if (column > draught && column <= next) {
          push(index, 1, resistance);
        }
      }

      draught = next > art.columns + 8 ? -1 : next;
    } else if (autoBlow > 0 && idle > autoBlow && !reduced) {
      draught = -6;
      idle = 0;
    }
  };

  const advance = (now: number) => {
    frame = requestAnimationFrame(advance);
    const seconds = Math.min(0.05, last === 0 ? 0 : (now - last) / 1000);
    last = now;
    clock += seconds;

    const beat = Math.floor(clock / TICK);
    const beaten = beat !== ticks;
    ticks = beat;

    if (printing) {
      print(seconds);
      draw();
      move();
    } else {
      burn(seconds);
      wait(seconds);

      if (beaten && !read().reduced) {
        draw();
      }
    }
  };

  return {
    breathe,
    gust,
    nextSheet: () => {
      if (!printing) {
        nextSheet();
      }
    },
    setCandle: (index: number, lit: boolean) => {
      setCandle(index, lit);
      draw();
    },
    setCake: (next: CakeArt) => {
      if (next === art) {
        return;
      }

      art = next;

      flames = art.candles.map((_, index) => newFlame(index));
      specks = [];
      aftermath = 0;
      head = Math.min(head, art.columns - 1);

      if (!printing) {
        emit({ type: "printed" });
      }

      draw();
      move();
    },
    start: () => {
      if (read().reduced) {
        finish();
      }

      draw();
      move();
      frame = requestAnimationFrame(advance);
    },
    stop: () => {
      cancelAnimationFrame(frame);
    },
    touch: () => {
      idle = 0;
      draught = -1;
    },
  };
};

export type Printer = ReturnType<typeof createPrinter>;
