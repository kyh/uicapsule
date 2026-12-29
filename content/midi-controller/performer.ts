import { animate, motionValue } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";

import type { Synth } from "./synth";
import type { LaneId, LanePoint, PadHit, Take } from "./take";

import { createSynth } from "./synth";
import { LANES, REST, mapLanes, overwrite, sampleLane } from "./take";

export const PAD_COUNT = 4;

const LONGEST_TAKE = 16;
const SHORTEST_TAKE = 0.4;
const WRITE_EVERY = 0.025;
const CENTER = { x: 0.5, y: 0.5 };

export type TransportMode = "idle" | "overdub" | "playing" | "recording";

export interface PerformerStatus {
  mode: TransportMode;
  /** True while the shipped take is loaded and nobody has used the transport. */
  showing: boolean;
  sound: boolean;
  take: Take;
}

interface Draft {
  hits: PadHit[];
  lanes: Record<LaneId, readonly LanePoint[]>;
}

const createPad = () => ({
  level: motionValue(0),
  originX: motionValue(0.5),
  originY: motionValue(0.5),
  press: motionValue(0),
});

export type PadDeck = ReturnType<typeof createPad>;

const draftOf = (take: Take) => ({ hits: [...take.hits], lanes: { ...take.lanes } });

/**
 * The hardware without its face: seven lanes and four pads as motion values, a clock that plays a
 * take back into them, and a recorder that writes whatever a hand is holding.
 */
export const createPerformer = (initial: Take) => {
  const values = mapLanes((lane) => motionValue(sampleLane(initial.lanes[lane], 0) ?? REST[lane]));
  const pads = Array.from({ length: PAD_COUNT }, createPad);
  const position = motionValue(0);
  const held = new Set<LaneId>();
  const sounding = new Set<number>();
  const written = new Map<LaneId, number>();
  const envelopes = new Map<number, AnimationPlaybackControls>();
  const listeners = new Set<() => void>();
  let status: PerformerStatus = { mode: "idle", showing: true, sound: false, take: initial };
  let draft: Draft = draftOf(initial);
  let synth: Synth | null = null;
  let speed = 1;
  let cued = false;
  let clock = 0;
  let frame = 0;
  let stamp = 0;

  const update = (change: Partial<PerformerStatus>) => {
    status = { ...status, ...change };

    for (const listener of listeners) {
      listener();
    }
  };

  const envelope = () => ({
    attack: 0.008 + values.attack.get() ** 2 * 0.22,
    decay: 0.05 + values.decay.get() ** 2 * 0.9,
    release: 0.09 + values.release.get() ** 2 * 1.4,
    sustain: 0.3 + values.sustain.get() * 0.7,
  });

  const strike = (index: number, velocity: number, origin = CENTER) => {
    const pad = pads[index];

    if (!pad) {
      return;
    }

    const { attack, decay, release, sustain } = envelope();
    const span = attack + decay;
    envelopes.get(index)?.stop();
    pad.originX.set(origin.x);
    pad.originY.set(origin.y);
    pad.press.set(1);
    envelopes.set(
      index,
      animate(pad.level, [pad.level.get(), velocity, velocity * sustain], {
        duration: span,
        ease: "easeOut",
        times: [0, attack / span, 1],
      }),
    );
    synth?.hit(index, velocity, { attack, decay, release, sustain });
  };

  const damp = (index: number) => {
    const pad = pads[index];

    if (pad) {
      const { release } = envelope();
      envelopes.get(index)?.stop();
      pad.press.set(0);
      envelopes.set(index, animate(pad.level, 0, { duration: release, ease: "easeOut" }));
      synth?.lift(index, release);
    }
  };

  const dampAll = () => {
    cued = false;
    sounding.clear();

    for (const index of pads.keys()) {
      damp(index);
    }
  };

  const isWriting = () => status.mode === "recording" || status.mode === "overdub";

  const write = (lane: LaneId) => {
    const since = written.get(lane) ?? clock;
    draft.lanes[lane] = overwrite(draft.lanes[lane], Math.min(since, clock), {
      at: clock,
      value: values[lane].get(),
    });
    written.set(lane, clock + 0.0001);
  };

  const closeHits = (at: number) => {
    draft.hits = draft.hits.map((hit) => (hit.end > at ? { ...hit, end: at } : hit));
  };

  const place = (at: number) => {
    for (const lane of LANES) {
      const value = sampleLane(status.take.lanes[lane], at);

      if (value !== undefined && !held.has(lane)) {
        values[lane].set(value);
      }
    }
  };

  const playHits = (from: number, to: number) => {
    for (const hit of status.take.hits) {
      if (hit.start >= from && hit.start < to) {
        sounding.add(hit.pad);
        strike(hit.pad, hit.velocity);
      }

      if (hit.end > from && hit.end <= to && sounding.delete(hit.pad)) {
        damp(hit.pad);
      }
    }
  };

  const writeHeld = () => {
    for (const lane of held) {
      if (clock - (written.get(lane) ?? 0) >= WRITE_EVERY) {
        write(lane);
      }
    }
  };

  const commitDraft = (duration: number) => {
    closeHits(duration);
    const take = { duration, hits: draft.hits, lanes: draft.lanes };
    draft = draftOf(take);
    written.clear();

    return take;
  };

  const wrap = (from: number, duration: number) => {
    playHits(from, duration + 0.001);

    if (status.mode === "overdub") {
      const take = commitDraft(duration);
      update({ take });

      for (const lane of held) {
        written.set(lane, 0);
      }
    }

    clock %= duration;
    playHits(0, clock);
  };

  const uncue = () => {
    if (cued) {
      dampAll();
    }
  };

  const run = (mode: TransportMode) => {
    uncue();
    update({ mode });
    cancelAnimationFrame(frame);
    stamp = 0;
    frame = requestAnimationFrame(tick);
  };

  const finishTake = () => {
    if (clock < SHORTEST_TAKE) {
      halt();

      return;
    }

    const take = commitDraft(clock);
    update({ take });
    clock = 0;
    run("playing");
  };

  const tick = (now: number) => {
    const elapsed = stamp === 0 ? 0 : Math.min(now - stamp, 64) / 1000;
    const from = clock;
    stamp = now;
    frame = requestAnimationFrame(tick);

    if (status.mode === "recording") {
      clock += elapsed;
      writeHeld();
      position.set(Math.min(1, clock / LONGEST_TAKE));

      if (clock >= LONGEST_TAKE) {
        finishTake();
      }

      return;
    }

    const { duration } = status.take;
    clock += elapsed * speed;

    if (clock >= duration) {
      wrap(from, duration);
    } else {
      playHits(from, clock);
    }

    if (status.mode === "overdub") {
      writeHeld();
    }

    place(clock);
    position.set(clock / duration);
  };

  const halt = () => {
    cancelAnimationFrame(frame);
    dampAll();
    draft = draftOf(status.take);
    written.clear();

    if (status.mode !== "idle") {
      update({ mode: "idle" });
    }
  };

  const cue = () => {
    cued = true;
    clock = 0;
    position.set(0);
    place(0);

    for (const hit of status.take.hits) {
      if (hit.start === 0) {
        envelopes.get(hit.pad)?.stop();
        pads[hit.pad]?.level.set(hit.velocity);
        pads[hit.pad]?.press.set(1);
      }
    }
  };

  const startRecording = () => {
    clock = 0;
    dampAll();
    written.clear();
    draft = {
      hits: [],
      lanes: mapLanes((lane) => [{ at: 0, value: values[lane].get() }]),
    };
    position.set(0);
    run("recording");
  };

  cue();

  return {
    cueShow: () => {
      if (status.showing && status.mode === "idle") {
        cue();
      }
    },
    grab: (lane: LaneId) => {
      held.add(lane);

      if (isWriting()) {
        written.set(lane, clock);
        write(lane);
      }
    },
    halt,
    hit: (index: number, velocity: number, origin?: { x: number; y: number }) => {
      strike(index, velocity, origin);

      if (isWriting()) {
        draft.hits.push({ end: Infinity, pad: index, start: clock, velocity });
      }
    },
    letGo: (lane: LaneId) => {
      if (held.delete(lane) && isWriting()) {
        write(lane);
      }
    },
    lift: (index: number) => {
      damp(index);

      if (isWriting()) {
        draft.hits = draft.hits.map((hit) =>
          hit.pad === index && hit.end === Infinity ? { ...hit, end: clock } : hit,
        );
      }
    },
    mute: () => {
      synth?.dispose();
      synth = null;
      update({ sound: false });
    },
    move: (lane: LaneId, value: number) => {
      values[lane].set(Math.min(1, Math.max(0, value)));
    },
    pads,
    perform: () => {
      if (status.showing && status.mode === "idle") {
        run("playing");
      }
    },
    pauseShow: () => {
      uncue();

      if (status.showing && status.mode !== "idle") {
        halt();
      }
    },
    position,
    rewind: () => {
      halt();
      update({ showing: false });
      cue();
    },
    setSpeed: (next: number) => {
      speed = next;
    },
    status: () => status,
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    togglePlay: () => {
      const { mode } = status;
      update({ showing: false });

      if (mode === "recording") {
        finishTake();
      } else if (mode === "idle") {
        run("playing");
      } else {
        halt();
      }
    },
    toggleRecord: () => {
      const { mode, showing } = status;
      update({ showing: false });

      if (mode === "recording") {
        finishTake();
      } else if (mode === "overdub") {
        update({ mode: "playing", take: commitDraft(status.take.duration) });
      } else if (mode === "playing" && !showing) {
        draft = draftOf(status.take);
        update({ mode: "overdub" });
      } else {
        startRecording();
      }
    },
    unmute: () => {
      synth ??= createSynth(values);
      update({ sound: true });
    },
    values,
    wake: (awake: boolean) => {
      synth?.setAwake(awake);
    },
  };
};

export type Performer = ReturnType<typeof createPerformer>;
