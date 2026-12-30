export interface DialSlot {
  angle: number;
  index: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Shortest signed distance in degrees from one heading to another. */
export const turnBetween = (from: number, to: number) => {
  const delta = (((to - from) % 360) + 360) % 360;

  return delta > 180 ? delta - 360 : delta;
};

export const polar = (angle: number, radius: number) => {
  const radians = (angle * Math.PI) / 180;

  return { x: Math.cos(radians) * radius, y: Math.sin(radians) * radius };
};

export const headingOf = ({ x, y }: Point) => (Math.atan2(y, x) * 180) / Math.PI;

/** Slots without an angle share the circle evenly, starting at twelve o'clock. */
export const placeSlots = (angles: readonly (number | undefined)[]) =>
  angles.map((angle, index) => ({ angle: angle ?? -90 + (index * 360) / angles.length, index }));

/** Half the tightest gap: past it a pull points at nothing, so an empty slot cancels. */
export const slotReach = (slots: readonly DialSlot[]) => {
  const gaps = slots.flatMap((slot) =>
    slots.flatMap((other) =>
      other.index === slot.index ? [] : [Math.abs(turnBetween(slot.angle, other.angle)) / 2],
    ),
  );

  return Math.min(180, ...gaps);
};

export const nearestSlot = (slots: readonly DialSlot[], heading: number) =>
  slots.toSorted(
    (a, b) => Math.abs(turnBetween(heading, a.angle)) - Math.abs(turnBetween(heading, b.angle)),
  )[0];

const travel = (from: number, to: number, direction: number) =>
  ((((to - from) * direction) % 360) + 360) % 360;

/** The next slot around the rim in either direction, skipping any empty stretch. */
export const neighbourSlot = (slots: readonly DialSlot[], from: DialSlot, direction: number) =>
  slots
    .filter((slot) => slot.index !== from.index)
    .toSorted(
      (a, b) => travel(from.angle, a.angle, direction) - travel(from.angle, b.angle, direction),
    )[0] ?? from;

interface TraceInput {
  center: Point;
  end: Point;
  from: number;
  radius: number;
}

const FILLET = 15;
const at = ({ x, y }: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;

const shifted = (origin: Point, by: Point) => ({ x: origin.x + by.x, y: origin.y + by.y });

const runRound = ({ center, from, radius }: TraceInput, leave: number, reach: number) => {
  const way = turnBetween(from, leave) > 0 ? 1 : -1;
  const runs = Math.abs(turnBetween(from, leave)) > 1;
  const corner = shifted(center, polar(leave, radius));
  const arc = `A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 0 ${way > 0 ? "1" : "0"} ${at(corner)}`;
  const pull = polar(runs ? leave + way * 90 : leave, radius * reach);

  return `M ${at(shifted(center, polar(from, radius)))} ${runs ? arc : ""} C ${at(shifted(corner, pull))}`;
};

/** Runs round the dish's inner lip from the picked icon, then peels off to the open row. */
export const traceAcross = (input: TraceInput) => {
  const { center, end, from } = input;
  const exit = headingOf({ x: end.x - center.x, y: end.y - center.y });
  const turn = turnBetween(from, exit);
  const leave = Math.abs(turn) > FILLET ? exit - Math.sign(turn) * FILLET : from;

  return `${runRound(input, leave, 0.2)} ${at({ x: end.x - 56, y: end.y })} ${at(end)}`;
};

const RIGHT_LEAVE = 78;
const LEFT_LEAVE = 165;
const BEND = 14;

/** The same line when the rows sit below: it drops into a gutter down their left side. */
export const traceDown = (input: TraceInput) => {
  const { center, end, from, radius } = input;
  const fromRight = turnBetween(from, 120) > 0;
  const past = fromRight ? turnBetween(from, RIGHT_LEAVE) <= 0 : turnBetween(from, LEFT_LEAVE) >= 0;
  const sideLeave = fromRight ? RIGHT_LEAVE : LEFT_LEAVE;
  const gutter = { x: end.x - 21, y: center.y + radius * 1.14 };

  return [
    runRound(input, past ? from : sideLeave, fromRight && !past ? 0.55 : 0.12),
    `${at({ x: gutter.x, y: gutter.y - radius * 0.22 })} ${at(gutter)}`,
    `V ${(end.y - BEND).toFixed(2)}`,
    `Q ${at({ x: gutter.x, y: end.y })} ${at({ x: gutter.x + BEND, y: end.y })}`,
    `H ${end.x.toFixed(2)}`,
  ].join(" ");
};
