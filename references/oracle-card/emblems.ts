export type Point = readonly [x: number, y: number];

export type Ink = "accent" | "ink" | "leaf";

export interface Stroke {
  /** Points along the cut, measured in card units from the center of the eye. */
  points: readonly Point[];
  ink?: Ink;
  width?: number;
  fill?: Ink;
}

/** Draws the woodcut around the eye. The panel reaches about 131 units sideways and 188 up. */
export type Emblem = (rays: number) => readonly Stroke[];

const STEP = 4;
const EDGE = 236;
const TURN = Math.PI * 2;
const UP = -Math.PI / 2;

const range = (count: number) => Array.from({ length: Math.max(0, count) }, (_, index) => index);

const along = (length: number, at: (t: number) => Point) => {
  const steps = Math.max(2, Math.ceil(length / STEP));

  return range(steps + 1).map((index) => at(index / steps));
};

const polar = (radius: number, angle: number, [x, y]: Point = [0, 0]) =>
  [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius] as const;

const line = ([ax, ay]: Point, [bx, by]: Point) =>
  along(Math.hypot(bx - ax, by - ay), (t) => [ax + (bx - ax) * t, ay + (by - ay) * t]);

const arc = (radius: number, from: number, to: number, center?: Point) =>
  along(Math.abs(to - from) * radius, (t) => polar(radius, from + (to - from) * t, center));

const spoke = (angle: number, from: number, to: number) =>
  line(polar(from, angle), polar(to, angle));

const bend = (points: readonly Point[]) =>
  points.slice(1).flatMap((point, index) => line(points[index] ?? point, point));

const architect: Emblem = (rays) => [
  ...range(rays).map((index) => ({ points: spoke((index / rays) * TURN, 8, EDGE), width: 2 })),
  { points: arc(80, UP, UP + TURN), width: 2 },
  {
    ink: "accent",
    points: bend([
      [0, -90],
      [90, 0],
      [0, 90],
      [-90, 0],
      [0, -90],
    ]),
    width: 1.2,
  },
];

const tide: Emblem = (rays) => {
  const rows = range(12).map((row) => 30 + row * 14);

  const waves = rows.flatMap((y, row) =>
    [-1, 1].map((side) => ({
      points: along(140, (t) => [
        side * t * 140,
        y + Math.cos(side * t * TURN * 2.5 + row * 1.05) * (2 + row * 0.55) - (row === 0 ? 2 : 0),
      ]),
      width: row % 3 === 0 ? 2.2 : 1.3,
    })),
  );

  const beams = range(Math.floor(rays / 2) + 1).map((index) => ({
    points: spoke(Math.PI + (index / Math.floor(rays / 2)) * Math.PI, 104, EDGE),
    width: 1.6,
  }));

  const phases = range(4).map((index) => {
    const step = index < 2 ? index - 2 : index - 1;
    const center = polar(84, UP + step * 0.565);
    const side = Math.sign(step);
    const bulge = Math.abs(step) === 2 ? 0.62 : 0.2;

    return {
      points: [
        ...arc(9, UP, UP + Math.PI * side, center),
        ...along(18, (t) => [
          center[0] + Math.sin(t * Math.PI) * 9 * side * bulge,
          center[1] + Math.cos(t * Math.PI) * 9,
        ]),
      ],
      width: 1.5,
    };
  });

  return [
    { points: arc(62, Math.PI, TURN), width: 2.2 },
    { points: arc(68, Math.PI, TURN), width: 1 },
    { points: arc(100, Math.PI, TURN), width: 1 },
    { ink: "accent", points: line([-131, 18], [131, 18]), width: 1.2 },
    ...phases,
    { fill: "leaf", points: arc(10, 0, TURN, [0, -84]), width: 1.8 },
    ...beams,
    ...waves,
  ];
};

const signal: Emblem = (rays) => {
  const fans = range(15).flatMap((ring) =>
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].map((axis, side) => {
      const half = side % 2 === 0 ? 0.62 : 0.44;
      const radius = 42 + ring * 12 + (side % 2) * 6;

      return {
        points: arc(radius, axis - half, axis + half),
        width: ring % 4 === 0 ? 2.6 : 1.3,
      };
    }),
  );

  const bolts = [1, 3, 5, 7].map((quarter) => {
    const angle = (quarter * Math.PI) / 4 + (quarter % 4 === 1 ? 0.09 : -0.09);

    return {
      ink: "accent" as const,
      points: bend(
        range(9).map((index) =>
          polar(24 + index * 24, angle + (index % 2 === 0 ? 1 : -1) * (2.4 / (8 + index * 4))),
        ),
      ),
      width: 1.6,
    };
  });

  const halo = range(rays * 2).map((index) => ({
    points: spoke(((index + 0.5) / (rays * 2)) * TURN, 34, 39),
    width: 1.3,
  }));

  return [...halo, ...fans, ...bolts];
};

const GATES = [-0.5, 0.36, -0.86, 0.06, 0.72, -0.3, 0.5, -0.7, 0.2, 0.9, -0.1, 0.6].map(
  (half) => half * Math.PI,
);

const labyrinth: Emblem = (rays) => {
  const rings = GATES.map((gate, index) => ({ gate, radius: 38 + index * 16 }));

  const walls = rings.map(({ gate, radius }, index) => ({
    points: arc(radius, gate + 9 / radius, gate + TURN - 9 / radius),
    width: index % 2 === 0 ? 2.4 : 1.6,
  }));

  const stops = rings.slice(1).flatMap(({ gate, radius }, index) =>
    range(Math.floor(rays / 4)).map((stop) => ({
      points: spoke(
        gate + 0.55 + (stop / Math.max(1, Math.floor(rays / 4))) * (TURN - 1) + index * 0.03,
        radius - 16,
        radius,
      ),
      width: 1.4,
    })),
  );

  const path = rings.flatMap(({ gate, radius }, index) => {
    const next = rings[index + 1];
    const into = polar(radius + 8, gate);
    const from = index === 0 ? polar(18, gate) : polar(radius - 8, gate);

    return [
      ...line(from, into),
      ...(next === undefined ? [] : arc(radius + 8, gate, next.gate).slice(1)),
    ];
  });

  return [...walls, ...stops, { ink: "accent", points: path, width: 1.8 }];
};

const petal = (angle: number, from: number, to: number, girth: number, side: number) =>
  along(to - from, (t) => {
    const [x, y] = polar(from + (to - from) * t, angle);
    const swell = Math.sin(Math.PI * t ** 0.8) * girth * side;

    return [x - Math.sin(angle) * swell, y + Math.cos(angle) * swell];
  });

const garden: Emblem = (rays) => {
  const count = Math.max(4, Math.round(rays / 2));

  const rows = [
    { from: 18, girth: 150 / count, ink: "accent" as const, shift: 0, to: 62, width: 1.5 },
    { from: 40, girth: 250 / count, ink: "ink" as const, shift: 0.5, to: 118, width: 2.2 },
    { from: 74, girth: 380 / count, ink: "ink" as const, shift: 0, to: 206, width: 1.8 },
  ];

  return rows.flatMap(({ from, girth, ink, shift, to, width }, row) =>
    range(count).flatMap((index) => {
      const angle = UP + ((index + shift) / count) * TURN;

      const outline = [-1, 1].map((side) => ({
        ink,
        points: petal(angle, from, to, girth, side),
        width,
      }));

      const veins = [-0.62, -0.3, 0, 0.3, 0.62].map((side) => ({
        ink,
        points: petal(angle, from, to - (to - from) * 0.12 * Math.abs(side), girth, side),
        width: 0.9,
      }));

      return row === 0 ? outline : [...outline, ...veins];
    }),
  );
};

const STARS: readonly Point[] = [
  [-96, -146],
  [-44, -118],
  [-70, -72],
  [18, -150],
  [84, -104],
  [104, -160],
  [92, 96],
  [44, 128],
  [78, 160],
  [-30, 152],
  [-92, 118],
  [-104, 62],
];

const FIGURES = [
  [0, 1, 2],
  [1, 3, 4, 5],
  [6, 7, 8],
  [7, 9, 10, 11],
];

const astronomer: Emblem = (rays) => {
  const orbits = [
    { planet: 5.6, size: 5, tilt: -0.42, x: 58, y: 24 },
    { planet: 2.5, size: 8, tilt: 0.5, x: 92, y: 40 },
    { planet: 0.55, size: 6, tilt: -0.18, x: 122, y: 58 },
  ].map(({ planet, size, tilt, x, y }) => {
    const at = (angle: number) =>
      [
        Math.cos(angle) * x * Math.cos(tilt) - Math.sin(angle) * y * Math.sin(tilt),
        Math.cos(angle) * x * Math.sin(tilt) + Math.sin(angle) * y * Math.cos(tilt),
      ] as const;

    return { center: at(planet), path: along((x + y) * 3.2, (t) => at(planet + t * TURN)), size };
  });

  const ticks = range(rays * 4).map((index) => ({
    points: spoke((index / (rays * 4)) * TURN, index % 4 === 0 ? 166 : 174, 180),
    width: index % 4 === 0 ? 2 : 1,
  }));

  const stars = STARS.flatMap((center, star) =>
    range(4).map((index) => ({
      points: line(
        polar(index % 2 === 0 ? 8 : 5, (index * Math.PI) / 4 + star, center),
        polar(index % 2 === 0 ? 8 : 5, (index * Math.PI) / 4 + star + Math.PI, center),
      ),
      width: index % 2 === 0 ? 1.8 : 1,
    })),
  );

  return [
    ...orbits.map(({ path }) => ({ points: path, width: 1.8 })),
    ...orbits.map(({ center, size }) => ({
      fill: "leaf" as const,
      points: arc(size, 0, TURN, center),
      width: 2,
    })),
    ...FIGURES.map((figure) => ({
      ink: "accent" as const,
      points: bend(figure.flatMap((star) => STARS.slice(star, star + 1))),
      width: 1.2,
    })),
    ...stars,
    { points: arc(180, UP, UP + TURN), width: 1.4 },
    { points: arc(186, UP, UP + TURN), width: 2.4 },
    ...ticks,
  ];
};

export const emblems = { architect, astronomer, garden, labyrinth, signal, tide };

const noise = (at: number) => {
  const value = Math.sin(at * 127.1) * 43_758.5453;

  return value - Math.floor(value);
};

const drift = (at: number) => {
  const cell = Math.floor(at);
  const t = at - cell;
  const ease = t * t * (3 - 2 * t);

  return noise(cell) * (1 - ease) + noise(cell + 1) * ease - 0.5;
};

/** Turns points into path data that wavers and slips like a hand-cut block. */
export const carve = (points: readonly Point[], seed: number, roughness: number) => {
  const give = roughness * Math.min(1, (points.length / 16) ** 2);

  return points
    .map(([x, y], index) => {
      const [fromX, fromY] = points[Math.max(0, index - 1)] ?? [x, y];
      const [toX, toY] = points[Math.min(points.length - 1, index + 1)] ?? [x, y];
      const length = Math.hypot(toX - fromX, toY - fromY) || 1;
      const slip = noise(Math.floor(index / 3) + seed * 31.7);
      const nick = slip > 0.965 ? (slip - 0.9825) * 150 : 0;
      const offset = (drift(index / 9 + seed * 13.3) * 1.7 + nick) * give;

      const px = x - ((toY - fromY) / length) * offset;
      const py = y + ((toX - fromX) / length) * offset;

      return `${index === 0 ? "M" : "L"}${px.toFixed(1)} ${py.toFixed(1)}`;
    })
    .join("");
};

export const rectangle = (x: number, y: number, width: number, height: number) =>
  bend([
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
    [x, y],
  ]);
