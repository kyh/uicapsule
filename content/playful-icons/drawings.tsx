"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { animate, motion, motionValue, useMotionValue, useTransform } from "motion/react";

import type { Act } from "./performance";
import { useBeat, usePose, useSprings } from "./performance";

const VIEW_BOX = { transformBox: "view-box" } as const;

const about = (x: number, y: number) => ({ ...VIEW_BOX, transformOrigin: `${x}px ${y}px` });

const side = (beat: number) => (beat % 2 === 0 ? 1 : -1);

const n = (value: number) => value.toFixed(3);

const useRelease = ({ isHeld }: Act, then: () => void) => {
  const wasHeld = useRef(false);
  const latest = useRef(then);

  useEffect(() => {
    latest.current = then;
  });

  useEffect(() => {
    if (wasHeld.current && !isHeld) {
      latest.current();
    }

    wasHeld.current = isHeld;
  }, [isHeld]);
};

export const BagDrawing = ({ act }: { act: Act }) => {
  const { kick } = useSprings();
  const swing = useMotionValue(0);
  const hop = useMotionValue(0);
  const pull = useMotionValue(0);
  const squash = usePose(act.isHeld ? 1 : 0, { stiffness: 480 });

  useBeat(act, (springs, at, beat) => {
    springs.kick(swing, 250 * side(beat), 0, { stiffness: 120, weight: 0.6 });
    springs.kick(pull, 26);
    at(130, () => {
      springs.kick(hop, -26);
    });
  });
  useRelease(act, () => {
    kick(hop, -95, 0, { stiffness: 260 });
  });

  const body = useTransform(squash, (s) => {
    const top = 6.5 + 3.4 * s;
    const b = 0.95 * s;

    return `M3.5,${n(top)} C3.2,${n(top)} ${n(3 - b)},${n(top + 0.3)} ${n(3.1 - b)},${n(top + 0.7)} L${n(4.2 - b)},16.5 C${n(4.3 - b)},17.5 4.8,18.5 6,18.5 L14,18.5 C15.2,18.5 ${n(15.7 + b)},17.5 ${n(15.8 + b)},16.5 L${n(16.9 + b)},${n(top + 0.7)} C${n(17 + b)},${n(top + 0.3)} 16.8,${n(top)} 16.5,${n(top)} Z`;
  });

  const handle = useTransform([squash, pull, swing], ([s = 0, p = 0, r = 0]: number[]) => {
    const top = 6.5 + 3.4 * s;
    const rise = Math.max(0.4, 4.5 + p - 1.8 * s);
    const lean = -r * 0.07;

    return `M7,${n(top)} L${n(7 + lean * 0.5)},${n(top - rise * 0.45)} C${n(7 + lean)},${n(top - rise * 0.78)} ${n(8 + lean)},${n(top - rise)} ${n(10 + lean)},${n(top - rise)} C${n(12 + lean)},${n(top - rise)} ${n(13 + lean)},${n(top - rise * 0.78)} ${n(13 + lean * 0.5)},${n(top - rise * 0.45)} L13,${n(top)}`;
  });

  return (
    <motion.g style={{ ...about(10, 2), rotate: swing, y: hop }}>
      <motion.path d={body} />
      <motion.path d={handle} />
    </motion.g>
  );
};

const LAYERS = [
  { crush: 6.2, hop: 62, launch: 150 },
  { crush: 3.9, hop: 52, launch: 104 },
  { crush: 1.5, hop: 42, launch: 62 },
  { crush: 0, hop: 30, launch: 22 },
] as const;

const drop = (index: number) => (values: number[]) =>
  (values[0] ?? 0) + (LAYERS[index]?.crush ?? 0) * (values[1] ?? 0);

export const BurgerDrawing = ({ act }: { act: Act }) => {
  const { kick } = useSprings();
  const lifts = useMemo(() => LAYERS.map(() => motionValue(0)), []);
  const tilt = useMotionValue(0);
  const squash = usePose(act.isHeld ? 1 : 0, { stiffness: 520 });

  useBeat(act, (springs, at, beat) => {
    for (const [index, layer] of LAYERS.entries()) {
      const lift = lifts[index];

      if (lift) {
        at(index * 70, () => {
          springs.kick(lift, -layer.hop, 0, { stiffness: 300 });
        });
      }
    }

    springs.kick(tilt, 130 * side(beat));
  });
  useRelease(act, () => {
    for (const [index, layer] of LAYERS.entries()) {
      const lift = lifts[index];

      if (lift) {
        kick(lift, -layer.launch, 0, { stiffness: 260 });
      }
    }
  });

  const bunY = useTransform([lifts[0] ?? tilt, squash], drop(0));
  const lettuceY = useTransform([lifts[1] ?? tilt, squash], drop(1));
  const pattyY = useTransform([lifts[2] ?? tilt, squash], drop(2));
  const spread = useTransform(squash, (s) => 1 + 0.13 * s);

  const bun = useTransform(squash, (s) => {
    const crown = 3 + 0.5 * s;

    return `M3,5 C3,4 4,${n(crown)} 10,${n(crown)} C16,${n(crown)} 17,4 17,5`;
  });

  const lettuce = useTransform([squash, lifts[1] ?? tilt], ([s = 0, lift = 0]: number[]) => {
    const a = 0.5 + 0.75 * s + Math.min(1.1, Math.abs(lift) * 0.28);
    const ripple = [6, 9, 12, 15].map((x) => `C${x - 2},${n(9 - a)} ${x - 1},${n(9 + a)} ${x},9`);

    return `M3,9 ${ripple.join(" ")} C16,${n(9 - a)} 17,9 17,9`;
  });

  return (
    <>
      <motion.path d={bun} style={{ ...about(10, 5), rotate: tilt, scaleX: spread, y: bunY }} />
      <motion.path d={lettuce} style={{ ...about(10, 9), scaleX: spread, y: lettuceY }} />
      <motion.path d="M3,13 L17,13" style={{ ...about(10, 13), scaleX: spread, y: pattyY }} />
      <motion.path d="M4,16 L16,16" style={{ ...about(10, 16), scaleX: spread, y: lifts[3] }} />
    </>
  );
};

const GAZE_MS = 2200;

const useGaze = () => {
  const target = useRef<SVGGElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springs = useSprings();

  useEffect(() => {
    let timer = 0;

    const glance = (dx: number, dy: number) => {
      springs.to(x, dx, { stiffness: 260, weight: 1.6 });
      springs.to(y, dy, { stiffness: 260, weight: 1.6 });
    };

    const follow = (event: PointerEvent) => {
      const box = target.current?.getBoundingClientRect();

      if (!box) {
        return;
      }

      const dx = event.clientX - (box.left + box.width / 2);
      const dy = event.clientY - (box.top + box.height / 2);
      const reach = Math.hypot(dx, dy) + box.width * 0.4;
      glance((dx / reach) * 1.55, (dy / reach) * 1.9);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        glance(0, 0);
      }, GAZE_MS);
    };

    window.addEventListener("pointermove", follow, { passive: true });

    return () => {
      window.removeEventListener("pointermove", follow);
      window.clearTimeout(timer);
    };
  }, [springs, x, y]);

  return { target, x, y };
};

const eye = (cx: number) => (g: number) => {
  const w = 0.02 + 1.25 * g;

  return `M${n(cx - w)},${n(9.05 + 0.55 * g)} Q${cx},${n(9.05 - 1.4 * g)} ${n(cx + w)},${n(9.05 + 0.55 * g)}`;
};

export const FaceDrawing = ({ act }: { act: Act }) => {
  const gaze = useGaze();
  const { kick } = useSprings();
  const wag = useMotionValue(0);
  const hop = useMotionValue(0);
  const lid = useMotionValue(1);
  const glee = usePose(act.isHeld ? 1 : 0, { stiffness: 520, weight: 1.4 });
  const smile = usePose(act.isHeld ? 1.7 : Number(act.isAwake) * 0.9);

  useBeat(act, (springs, at, beat) => {
    springs.kick(wag, 200 * side(beat));
    springs.kick(hop, -18);
    at(180, () => {
      animate(lid, [lid.get(), 0.24, 1], { duration: 0.2 / springs.speed, times: [0, 0.4, 1] });
    });

    if (!act.isAwake) {
      springs.to(gaze.x, 1.4 * side(beat), { weight: 1.6 });
      at(520, () => {
        springs.to(gaze.x, 0, { weight: 1.6 });
      });
    }
  });
  useRelease(act, () => {
    kick(hop, -70, 0, { stiffness: 260 });
  });

  const squeeze = useTransform(glee, (g) => 1 - 0.1 * g);
  const bulge = useTransform(glee, (g) => 1 + 0.08 * g);
  const turn = useTransform([wag, gaze.x], ([w = 0, x = 0]: number[]) => w + x * 3);

  const left = useTransform(glee, eye(7.5));
  const right = useTransform(glee, eye(12.5));
  const eyeStroke = useTransform(glee, (g) => 2.5 - g);

  const mouth = useTransform(smile, (s) => {
    const w = 2 + 0.5 * s;
    const depth = 13.95 + 0.85 * s;

    return `M${n(10 - w)},13 C${n(10 - w * 0.5)},${n(depth)} ${n(10 + w * 0.5)},${n(depth)} ${n(10 + w)},13`;
  });

  const mouthX = useTransform(gaze.x, (x) => x * 0.75);
  const mouthY = useTransform(gaze.y, (y) => y * 0.5);

  return (
    <motion.g
      ref={gaze.target}
      style={{ ...about(10, 18), rotate: turn, scaleX: bulge, scaleY: squeeze, y: hop }}
    >
      <path d="M10,2 C6,2 3,5 3.5,10 C4,15 5,18 10,18 C15,18 16,15 16.5,10 C17,5 14,2 10,2 Z" />
      <motion.g style={{ ...about(10, 9), scaleY: lid, x: gaze.x, y: gaze.y }}>
        <motion.path d={left} strokeWidth={eyeStroke} />
        <motion.path d={right} strokeWidth={eyeStroke} />
      </motion.g>
      <motion.path d={mouth} style={{ x: mouthX, y: mouthY }} />
    </motion.g>
  );
};

export const SearchDrawing = ({ act }: { act: Act }) => {
  const { kick } = useSprings();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const turn = useMotionValue(0);
  const zoom = usePose(act.isHeld ? 1 : 0, { stiffness: 460 });

  useBeat(act, (springs, at, beat) => {
    const way = side(beat);
    const soft = { stiffness: 190, weight: 1.25 };

    const lean = (dx: number, dy: number, angle: number) => () => {
      springs.to(x, dx * springs.energy, soft);
      springs.to(y, dy * springs.energy, soft);
      springs.to(turn, angle * springs.energy, soft);
    };

    lean(-2.4 * way, 1.6, -14 * way)();
    at(300, lean(2.6 * way, -1.2, 16 * way));
    at(640, lean(0, 0, 0));
  });
  useRelease(act, () => {
    kick(turn, 420);
  });

  const lensScale = useTransform(zoom, (z) => 1 + 0.24 * z);

  const glint = useTransform([turn, zoom], ([r = 0, z = 0]: number[]) =>
    Math.min(1, Math.abs(r) / 9 + z),
  );

  const slide = useTransform(turn, (r) => -r * 2.4);

  const handle = useTransform(zoom, (z) => `M${n(13 + 0.45 * z)},${n(14 + 0.45 * z)} L17.5,18.5`);

  return (
    <motion.g style={{ ...about(17.5, 18.5), rotate: turn, x, y }}>
      <motion.g style={{ ...about(12.7, 13.7), scale: lensScale }}>
        <path d="M8.5,3.5 C5,3.5 2.5,6 2.5,9.5 C2.5,13 5,15.5 8.5,15.5 C12,15.5 14.5,13 14.5,9.5 C14.5,6 12,3.5 8.5,3.5 Z" />
        <motion.path
          d="M5.4,8.6 C5.7,7.3 6.5,6.6 7.6,6.3"
          strokeWidth={1}
          style={{ ...about(8.5, 9.5), opacity: glint, rotate: slide }}
        />
      </motion.g>
      <motion.path d={handle} />
    </motion.g>
  );
};

const HEART =
  "M10,17.5 C10,17.5 3,13 3,8 C3,5 5,3 7.5,3 C9,3 10,4 10,4 C10,4 11,3 12.5,3 C15,3 17,5 17,8 C17,13 10,17.5 10,17.5 Z";

const heartLevel = ({ isAwake, isOn }: Act) => {
  if (isOn) {
    return 1.12;
  }

  return isAwake ? 0.46 : -0.08;
};

export const HeartDrawing = ({ act }: { act: Act }) => {
  const clip = useId();
  const { kick } = useSprings();
  const beatScale = useMotionValue(1);
  const slosh = useMotionValue(0);
  const level = usePose(heartLevel(act), { stiffness: 130, weight: 1.3 });
  const squeeze = usePose(act.isHeld ? 0.82 : 1, { stiffness: 520 });

  useBeat(act, (springs, at, beat) => {
    springs.kick(beatScale, 4.4, 1, { stiffness: 420, weight: 1.2 });
    springs.kick(slosh, 34 * side(beat), 0, { stiffness: 110, weight: 0.5 });
    at(210, () => {
      springs.kick(beatScale, 5.6, 1, { stiffness: 420, weight: 1.2 });
    });
  });
  useRelease(act, () => {
    kick(slosh, 60, 0, { stiffness: 110, weight: 0.5 });
  });

  const scale = useTransform([beatScale, squeeze], ([b = 1, s = 1]: number[]) => b * s);

  const liquid = useTransform([level, slosh], ([l = 0, tilt = 0]: number[]) => {
    const y = 18 - 15.5 * l;

    return `M0,${n(y + tilt)} Q5,${n(y + tilt * 0.2 - 1.1)} 10,${n(y)} T20,${n(y - tilt)} L20,21 L0,21 Z`;
  });

  return (
    <motion.g style={{ ...about(10, 11), scale }}>
      <clipPath id={clip}>
        <path d={HEART} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <motion.path d={liquid} fill="var(--icon-heart, #ff5a1f)" stroke="none" />
      </g>
      <path
        d={HEART}
        className="transition-[stroke] duration-200"
        stroke={act.isOn ? "var(--icon-heart, #ff5a1f)" : "currentColor"}
      />
    </motion.g>
  );
};

const RAYS = [
  [10, 6, 10, 3],
  [13, 7, 15, 4],
  [14, 10, 17, 10],
  [13, 13, 15, 16],
  [10, 14, 10, 17],
  [7, 13, 5, 16],
  [6, 10, 3, 10],
  [7, 7, 5, 4],
] as const;

const crescent = (night: number) => {
  const r = 2 + 4.7 * night;
  const bite = Math.max(0.02, Math.min(1, night)) * 1.02;
  const tip = (angle: number) => `${n(10 + r * Math.cos(angle))},${n(10 + r * Math.sin(angle))}`;
  const facing = -Math.PI / 4;
  const depth = r * Math.cos(bite) - 1.72 * r * Math.min(1, Math.max(0, night)) * 0.62;

  const control = (spread: number) =>
    `${n(10 + depth * Math.cos(facing) - spread * Math.sin(facing))},${n(10 + depth * Math.sin(facing) + spread * Math.cos(facing))}`;

  const width = r * Math.sin(bite) * 0.62;

  return `M${tip(facing + bite)} A${n(r)},${n(r)} 0 1 1 ${tip(facing - bite)} C${control(-width)} ${control(width)} ${tip(facing + bite)} Z`;
};

export const SunDrawing = ({ act }: { act: Act }) => {
  const { kick } = useSprings();
  const spin = useMotionValue(0);
  const flare = useMotionValue(0);
  const rock = useMotionValue(0);
  const quarter = useRef(0);
  const night = usePose(act.isOn ? 1 : 0, { stiffness: 210, weight: 1.35 });
  const tuck = usePose(act.isHeld ? 1 : 0, { stiffness: 480 });

  useBeat(act, (springs, at, beat) => {
    if (act.isOn) {
      springs.kick(rock, 190 * side(beat), 0, { stiffness: 150, weight: 0.8 });
    } else {
      quarter.current += 1;
      springs.to(spin, quarter.current * 90, { stiffness: 95 });
      springs.kick(flare, 7);
      at(240, () => {
        springs.kick(flare, 8);
      });
    }
  });
  useRelease(act, () => {
    kick(flare, 14);
  });

  const reach = useTransform([flare, tuck, night], ([f = 0, t = 0, d = 0]: number[]) =>
    Math.max(0, (1 + f - 0.72 * t) * (1 - Math.min(1, d * 1.35))),
  );

  const rays = useTransform([reach, night], ([k = 0, d = 0]: number[]) =>
    RAYS.map(([x1, y1, x2, y2]) => {
      const pull = Math.min(1, Math.max(0, d)) * 0.5;
      const sx = x1 + (10 - x1) * pull;
      const sy = y1 + (10 - y1) * pull;

      return `M${n(sx)},${n(sy)} L${n(sx + (x2 - x1) * k)},${n(sy + (y2 - y1) * k)}`;
    }).join(" "),
  );

  const rayOpacity = useTransform(reach, [0.12, 0.4], [0, 1]);
  const core = useTransform([night, tuck], ([d = 0, t = 0]: number[]) => crescent(d + 0.12 * t));
  const moonFill = useTransform(night, [0.08, 0.4], [0, 1]);

  return (
    <motion.g style={{ ...about(10, 10), rotate: rock }}>
      <motion.path d={rays} style={{ ...about(10, 10), opacity: rayOpacity, rotate: spin }} />
      <motion.path
        d={core}
        fill="var(--icon-moon, #a8d0e6)"
        stroke="none"
        style={{ opacity: moonFill }}
      />
      <motion.path d={core} />
    </motion.g>
  );
};

const STAR_CENTER = { x: 10, y: 10.4 };

const STAR_TIPS = [
  [10, 2],
  [17.5, 7.5],
  [14.5, 17],
  [5.5, 17],
  [2.5, 7.5],
] as const;

const STAR_NOTCHES = [
  [12, 7],
  [13.5, 11.5],
  [10, 14.5],
  [6.5, 11.5],
  [8, 7],
] as const;

const starPath = (arms: readonly number[]) => {
  const points = STAR_TIPS.flatMap(([x, y], index) => {
    const stretch = 1 + (arms[index] ?? 0);
    const [notchX, notchY] = STAR_NOTCHES[index] ?? [x, y];

    return [
      `${n(STAR_CENTER.x + (x - STAR_CENTER.x) * stretch)},${n(STAR_CENTER.y + (y - STAR_CENTER.y) * stretch)}`,
      `${notchX},${notchY}`,
    ];
  });

  return `M${points.join(" L")} Z`;
};

export const StarDrawing = ({ act }: { act: Act }) => {
  const springs = useSprings();
  const arms = useMemo(() => STAR_TIPS.map(() => motionValue(0)), []);
  const rock = useMotionValue(0);
  const burst = useMotionValue(1);
  const wasOn = useRef(act.isOn);
  const shrink = usePose(act.isHeld ? 1 : 0, { stiffness: 480 });
  const spin = usePose(act.isOn ? 360 : 0, { stiffness: 120, weight: 1.3 });
  const fill = usePose(act.isOn ? 1 : 0, { stiffness: 260 });

  useBeat(act, ({ kick }, at, beat) => {
    kick(rock, 330 * side(beat), 0, { stiffness: 190, weight: 0.8 });

    for (const [index, arm] of arms.entries()) {
      at(index * 55, () => {
        kick(arm, 5.5, 0, { stiffness: 380 });
      });
    }
  });

  useEffect(() => {
    if (act.isOn && !wasOn.current && !springs.isStill) {
      burst.set(0);
      animate(burst, 1, { duration: 0.6 / springs.speed, ease: [0.16, 1, 0.3, 1] });
    }

    wasOn.current = act.isOn;
  }, [act.isOn, burst, springs]);

  const outline = useTransform(arms, (values: number[]) => starPath(values));

  const turn = useTransform(
    [rock, spin, shrink],
    ([r = 0, s = 0, h = 0]: number[]) => r + s - 22 * h,
  );

  const scale = useTransform(shrink, (h) => 1 - 0.2 * h);
  const inner = useTransform(fill, (f) => Math.min(1, Math.max(0, f)));

  const sparks = useTransform(burst, (b) =>
    STAR_NOTCHES.map(([x, y]) => {
      const dx = x - STAR_CENTER.x;
      const dy = y - STAR_CENTER.y;
      const length = Math.hypot(dx, dy);
      const from = 6.4 + 4.4 * b;
      const to = from + 2.2 * (1 - b);

      return `M${n(STAR_CENTER.x + (dx / length) * from)},${n(STAR_CENTER.y + (dy / length) * from)} L${n(STAR_CENTER.x + (dx / length) * to)},${n(STAR_CENTER.y + (dy / length) * to)}`;
    }).join(" "),
  );

  const sparkOpacity = useTransform(burst, [0, 0.02, 0.6, 0.98], [0, 1, 1, 0]);

  return (
    <>
      <motion.path d={sparks} style={{ opacity: sparkOpacity }} />
      <motion.g style={{ ...about(10, 11), rotate: turn, scale }}>
        <motion.path
          d={outline}
          fill="var(--icon-star, #e6d825)"
          stroke="none"
          style={{ ...about(10, 10.6), scale: inner }}
        />
        <motion.path d={outline} />
      </motion.g>
    </>
  );
};

const INK_START = 3;
const INK_SPAN = 14;
const INK_REST = 6 / INK_SPAN;
const LOOPS = 4;

const inkPoint = (t: number, curl: number) => {
  const phase = t * LOOPS * Math.PI * 2;
  const ripple = -0.26 * Math.sin((t / INK_REST) * Math.PI * 2) * (1 - curl);

  return {
    x: INK_START + INK_SPAN * t - 1.45 * curl * Math.sin(phase),
    y: 19 + ripple - 1.5 * curl * (1 - Math.cos(phase)),
  };
};

export const PencilDrawing = ({ act }: { act: Act }) => {
  const springs = useSprings();
  const ink = useMotionValue(INK_REST);
  const curl = useMotionValue(0);
  const down = useMotionValue(0);
  const wobble = useMotionValue(0);
  const press = usePose(act.isHeld ? 1 : 0, { stiffness: 480 });

  useBeat(act, ({ kick, speed, to }, at) => {
    to(down, 1, { stiffness: 420, weight: 1.5 });
    to(curl, 1, { stiffness: 300, weight: 2 });
    animate(ink, 0, { duration: 0.14 / speed, ease: "easeOut" });
    kick(wobble, 90);
    at(160, () => {
      animate(ink, 1, { duration: 0.82 / speed, ease: [0.45, 0.05, 0.55, 0.95] });
    });
    at(1010, () => {
      to(down, 0, { stiffness: 240 });
      kick(wobble, -160);
      to(ink, INK_REST, { stiffness: 170, weight: 1.4 });
      to(curl, 0, { stiffness: 170, weight: 1.6 });
    });
  });
  useRelease(act, () => {
    springs.kick(wobble, -240);
  });

  const line = useTransform([ink, curl], ([t = 0, c = 0]: number[]) => {
    const steps = Math.max(2, Math.ceil(Math.max(0, t) * 90));

    const points = Array.from({ length: steps + 1 }, (_, index) => {
      const { x, y } = inkPoint((Math.max(0, t) * index) / steps, c);

      return `${n(x)},${n(y)}`;
    });

    return `M${points.join(" L")}`;
  });

  const x = useTransform(
    [ink, curl, down],
    ([t = 0, c = 0, d = 0]: number[]) => (inkPoint(t, c).x - 3) * d,
  );

  const y = useTransform(
    [ink, curl, down, press],
    ([t = 0, c = 0, d = 0, p = 0]: number[]) => (inkPoint(t, c).y - 17) * d + 1.4 * p * (1 - d),
  );

  const turn = useTransform(
    [wobble, press, down],
    ([w = 0, p = 0, d = 0]: number[]) => w - 13 * p + 5 * d,
  );

  const crush = useTransform(press, (p) => 1 - 0.1 * p);
  const opacity = useTransform(curl, [0, 1], [0.5, 0.95]);

  return (
    <>
      <motion.path d={line} strokeWidth={1} style={{ opacity }} />
      <motion.g style={{ ...about(3, 17), rotate: turn, scale: crush, x, y }}>
        <path d="M13.5,3.5 L16.5,6.5 L7,16 L3,17 L4,13 L13.5,3.5 Z" />
        <path d="M11.5,5.5 L14.5,8.5" />
      </motion.g>
    </>
  );
};
