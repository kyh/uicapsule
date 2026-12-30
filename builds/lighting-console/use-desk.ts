import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import { createDeskOutput, nudge } from "./desk-output";
import type { DeskOutput, Dial } from "./desk-output";
import { darkLook, defaultScenes } from "./look";
import type { Look, Scene } from "./look";

const noop = () => null;

const IDLE = 9000;

export type DeskPage = "gel" | "level";

interface DeskState {
  armed: boolean;
  blackout: boolean;
  look: Look;
  loop: boolean;
  master: number;
  note: string | null;
  output: DeskOutput;
  page: DeskPage;
  recalls: number;
  running: boolean;
  scene: number;
  scenes: readonly Scene[];
}

type DeskAction =
  | { type: "changed"; change: Partial<Look>; note?: string }
  | { type: "patched"; patch: Partial<Omit<DeskState, "look" | "output" | "recalls" | "scenes">> }
  | { type: "recalled"; scene: number }
  | { type: "stored"; look: Look; scene: number };

const reduce = (state: DeskState, action: DeskAction) => {
  if (action.type === "changed") {
    return { ...state, look: { ...state.look, ...action.change }, note: action.note ?? state.note };
  }

  if (action.type === "patched") {
    return { ...state, ...action.patch };
  }

  if (action.type === "recalled") {
    const look = state.scenes[action.scene]?.look ?? state.look;

    return { ...state, look, note: null, recalls: state.recalls + 1, scene: action.scene };
  }

  return {
    ...state,
    armed: false,
    look: action.look,
    note: `STORED M${action.scene + 1}`,
    scene: action.scene,
    scenes: state.scenes.map((scene, index) =>
      index === action.scene ? { ...scene, look: action.look } : scene,
    ),
  };
};

const swap = <Value>(list: readonly Value[], index: number, value: Value) =>
  list.map((entry, at) => (at === index ? value : entry));

const openDesk = (scenes: readonly Scene[], scene: number, running: boolean) => {
  const look = scenes[scene]?.look ?? darkLook;

  const desk: DeskState = {
    armed: false,
    blackout: false,
    look,
    loop: true,
    master: 1,
    note: null,
    output: createDeskOutput(look),
    page: "level",
    recalls: 0,
    running,
    scene,
    scenes,
  };

  return desk;
};

export interface DeskOptions {
  /** Runs the cue list by itself until someone touches the desk, then again once they leave it. */
  autorun?: boolean;
  /** Seconds a crossfade takes. */
  fade?: number;
  /** Seconds a scene stays up when the cue list runs. */
  hold?: number;
  /** Scene that is up. Changing it crossfades to the new one. */
  scene?: number;
  scenes?: readonly Scene[];
}

export const useDesk = ({
  autorun = false,
  fade = 2.4,
  hold = 3,
  scene: wanted = 0,
  scenes = defaultScenes,
}: DeskOptions) => {
  const [state, dispatch] = useReducer(reduce, null, () => openDesk(scenes, wanted, autorun));
  const idleRef = useRef(0);
  const { look, loop, output, recalls, running, scene } = state;

  const recall = (next: number) => {
    const target = state.scenes[next]?.look;

    if (target) {
      dispatch({ scene: next, type: "recalled" });
      output.fadeTo(target, fade);
    }
  };

  const touch = () => {
    window.clearTimeout(idleRef.current);

    if (autorun) {
      idleRef.current = window.setTimeout(() => {
        dispatch({ patch: { armed: false, blackout: false, running: true }, type: "patched" });
        nudge(output.blackout, 1, true);
      }, IDLE);
    }

    if (running) {
      dispatch({ patch: { running: false }, type: "patched" });
    }
  };

  const advance = useEffectEvent(() => {
    const next = (scene + 1) % state.scenes.length;

    if (next === 0 && !loop) {
      dispatch({ patch: { running: false }, type: "patched" });
    } else {
      recall(next);
    }
  });

  const follow = useEffectEvent((next: number) => {
    if (next !== scene) {
      touch();
      recall(next);
    }
  });

  useEffect(() => {
    follow(wanted);
  }, [wanted]);

  useEffect(() => {
    if (!running) {
      return noop;
    }

    const wait = hold + (recalls === 0 ? 0 : fade);
    const timer = window.setTimeout(advance, wait * 1000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fade, hold, recalls, running]);

  useEffect(
    () => () => {
      window.clearTimeout(idleRef.current);
    },
    [],
  );

  return {
    handleBlackout: (blackout: boolean) => {
      touch();
      dispatch({ patch: { blackout }, type: "patched" });
      nudge(output.blackout, blackout ? 0 : 1, true);
    },
    handleDial: (dial: Dial, value: number, smooth: boolean) => {
      touch();
      dispatch({
        change: { [dial]: value },
        note: `${dial.toUpperCase()}:${Math.round(value * 100)}`,
        type: "changed",
      });
      nudge(output[dial], value, smooth);
    },
    handleHouse: (up: boolean) => {
      touch();
      const house = up ? 1 : 0;
      dispatch({ change: { house }, note: `HOUSE:${up ? "UP" : "DOWN"}`, type: "changed" });
      output.fadeHouse(house);
    },
    handleLane: (page: DeskPage, head: number, value: number, smooth: boolean) => {
      touch();
      const isLevel = page === "level";
      const lane = isLevel ? output.levels[head] : output.gels[head];
      dispatch({
        change: isLevel
          ? { levels: swap(look.levels, head, value) }
          : { gels: swap(look.gels, head, value) },
        note: `CH:${head + 1} ${isLevel ? "VAL" : "GEL"}:${Math.round(value * 255)}`,
        type: "changed",
      });

      if (lane) {
        nudge(lane, value, smooth);
      }
    },
    handleLatch: (head: number, held: boolean) => {
      touch();
      const lane = output.latches[head];
      dispatch({
        change: { latches: swap(look.latches, head, held) },
        note: `CH:${head + 1} ${held ? "FULL" : "FADER"}`,
        type: "changed",
      });

      if (lane) {
        nudge(lane, held ? 1 : 0, true);
      }
    },
    handleLoop: (next: boolean) => {
      dispatch({ patch: { loop: next }, type: "patched" });
    },
    handleMaster: (master: number, smooth: boolean) => {
      touch();
      dispatch({
        patch: { master, note: `MASTER:${Math.round(master * 100)}` },
        type: "patched",
      });
      nudge(output.master, master, smooth);
    },
    handlePage: (page: DeskPage) => {
      touch();
      dispatch({ patch: { page }, type: "patched" });
    },
    handleRecord: (armed: boolean) => {
      touch();
      dispatch({
        patch: { armed, note: armed ? "PICK M1-M4" : null },
        type: "patched",
      });
    },
    handleRun: (next: boolean) => {
      touch();
      window.clearTimeout(idleRef.current);
      dispatch({ patch: { armed: false, running: next }, type: "patched" });

      if (next) {
        recall((scene + 1) % state.scenes.length);
      }
    },
    state,
    handleStop: () => {
      touch();
      dispatch({ change: output.hold(), note: "HELD", type: "changed" });
      dispatch({ patch: { armed: false, running: false }, type: "patched" });
    },
    handleScene: (next: number) => {
      touch();

      if (state.armed) {
        dispatch({ look: output.hold(), scene: next, type: "stored" });
      } else {
        recall(next);
      }
    },
  };
};

export type Desk = ReturnType<typeof useDesk>;
