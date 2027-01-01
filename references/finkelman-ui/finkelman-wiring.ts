/** The properties and methods Finkelman's elements share, each on the controls that have it. */
export interface FinkelmanElement extends HTMLElement {
  arrive?: () => void;
  done?: () => void;
  lock?: () => void;
  notify?: () => void;
  reset?: () => void;
  ring?: (messages: number) => void;
  say?: (line: string) => void;
  set?: (progress: number) => void;
  show?: (message: string, detail?: string) => void;
  start?: () => void;
  state?: string;
  thinking?: boolean;
  value?: number | string;
}

type Cleanup = () => void;

const load =
  (paint: (el: FinkelmanElement, progress: number) => void) => (el: FinkelmanElement) => {
    let progress = 0;
    paint(el, 0);

    const timer = setInterval(() => {
      progress = Math.min(1, progress + Math.random() * 0.05);
      paint(el, progress);

      if (progress >= 1) {
        clearInterval(timer);
      }
    }, 120);

    return () => {
      clearInterval(timer);
    };
  };

const percent = (el: FinkelmanElement, progress: number) => {
  el.value = Math.round(progress * 100);
};

const fraction = (el: FinkelmanElement, progress: number) => {
  el.set?.(progress);
};

const cycle = (states: readonly string[]) => (el: FinkelmanElement) => {
  el.state = states[(states.indexOf(el.state ?? "") + 1) % states.length];

  return null;
};

const settleAfter =
  (event: string, delay: number, settle: (el: FinkelmanElement) => void) =>
  (el: FinkelmanElement) => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const listen = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        settle(el);
      }, delay);
    };

    el.addEventListener(event, listen);

    return () => {
      clearTimeout(timer);
      el.removeEventListener(event, listen);
    };
  };

const resetAfter = (event: string, delay: number) =>
  settleAfter(event, delay, (el) => {
    el.reset?.();
  });

const checkAfterClick = settleAfter("click", 760, (el) => {
  el.done?.();
});

const REPLIES = [
  "On it. Give me a minute, then come back and be impressed.",
  "Good idea. I had it first, but good idea.",
  "That is three jobs wearing one coat. Which one do you want today?",
  "Done. I also fixed the thing you were about to notice.",
] as const;

const cannedReplies = (el: FinkelmanElement) => {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let turn = 0;

  const later = (delay: number, act: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      act();
    }, delay);

    timers.add(timer);
  };

  const answer = () => {
    const line = REPLIES[turn % REPLIES.length] ?? REPLIES[0];
    turn += 1;
    later(700, () => {
      el.thinking = true;
    });
    later(2300, () => {
      el.say?.(line);
    });
  };

  el.addEventListener("send", answer);

  return () => {
    el.removeEventListener("send", answer);

    for (const timer of timers) {
      clearTimeout(timer);
    }
  };
};

const madeUpVoice = (el: FinkelmanElement) => {
  const fall = () => {
    el.setAttribute("demo", "");
    el.start?.();
  };

  el.addEventListener("error", fall, { once: true });

  return () => {
    el.removeEventListener("error", fall);
  };
};

const summon = (el: FinkelmanElement) => {
  const run = load(fraction);
  let stop = run(el);

  const timer = setInterval(() => {
    stop();
    el.reset?.();
    stop = run(el);
  }, 12_000);

  return () => {
    clearInterval(timer);
    stop();
  };
};

const press = (act: (el: FinkelmanElement) => void) => (el: FinkelmanElement) => {
  act(el);

  return null;
};

const reset = press((el) => {
  el.reset?.();
});

const LOADS = [9, 24, 31, 31, 47, 68, 68, 68, 86, 100] as const;

const loadInStalls = (el: FinkelmanElement) => {
  let step = 0;
  el.value = 0;

  const timer = setInterval(() => {
    el.value = LOADS[step];
    step += 1;

    if (step === LOADS.length) {
      clearInterval(timer);
    }
  }, 620);

  return () => {
    clearInterval(timer);
  };
};

const notifyOnPress = (el: FinkelmanElement) => {
  const arrive = () => {
    el.notify?.();
  };

  el.addEventListener("press", arrive);

  return () => {
    el.removeEventListener("press", arrive);
  };
};

const CONNECT = {
  "loud-ui/chat": cannedReplies,
  "loud-ui/voice": madeUpVoice,
  "overkill-ui/toast": notifyOnPress,
  "paradise-os-ui/cd-dial": (el: FinkelmanElement, base: string) => {
    el.setAttribute("tracks", `${base}audio/`);

    return null;
  },
  "pinball-ui/drain": resetAfter("commit", 1600),
  "pixel-worlds/hoard": resetAfter("hoard:delete", 2600),
  "pixel-worlds/raven": resetAfter("raven:sent", 2600),
  "pixel-worlds/sigil": summon,
  "sakuga-vfx/button": checkAfterClick,
} satisfies Record<string, (el: FinkelmanElement, base: string) => Cleanup | null>;

const TRIGGERS = {
  "aura-clash-ui/meter": { label: "Power up", run: load(percent) },
  "aura-clash-ui/toast": {
    label: "Save",
    run: press((el) => {
      el.arrive?.();
    }),
  },
  "fishbowl-ui/progress": { label: "Fill the bowl", run: load(percent) },
  "fruit-studio-ui/button": { label: "Fresh fig", run: reset },
  "hangtag-ui/progress": { label: "Load", run: load(fraction) },
  "hangtag-ui/toast": {
    label: "Ship it",
    run: press((el) => {
      el.show?.("Order shipped", "Arrives Friday");
    }),
  },
  "loud-ui/approve": { label: "Undo", run: reset },
  "loud-ui/bell": {
    label: "One message",
    run: press((el) => {
      el.ring?.(1);
    }),
  },
  "loud-ui/keypad": {
    label: "Lock it (code 2580)",
    run: press((el) => {
      el.lock?.();
    }),
  },
  "loud-ui/orb": {
    label: "Next state",
    run: cycle(["idle", "listening", "thinking", "working", "talking", "needs", "done", "error"]),
  },
  "loud-ui/progress": { label: "Download", run: load(percent) },
  "loud-ui/toast": {
    label: "Save",
    run: press((el) => {
      el.show?.("Saved");
    }),
  },
  "rubber-hose-ui/toast": {
    label: "Save",
    run: press((el) => {
      el.show?.("Saved successfully!", "Saved!");
    }),
  },
  "sakuga-vfx/toast": {
    label: "Save",
    run: press((el) => {
      el.show?.("Saved!");
    }),
  },
  "specimen-ui/loading": { label: "Load", run: loadInStalls },
  "zen-sand-ui/thinking": {
    label: "Next state",
    run: cycle(["thinking", "searching", "tool", "writing", "idle"]),
  },
} satisfies Record<string, { label: string; run: (el: FinkelmanElement) => Cleanup | null }>;

const has = <T extends object>(map: T, key: PropertyKey): key is keyof T => Object.hasOwn(map, key);

const HANG_TIME_LOOK = "original";

const dressHangTime = () => {
  if (window.HangTime && window.HangTime.look !== HANG_TIME_LOOK) {
    window.HangTime.look = HANG_TIME_LOOK;
  }
};

/** Attaches what a control's page must do for it, before it is placed. Returns the cleanup. */
export const connectControl = (id: string, el: FinkelmanElement, base: string) => {
  if (id.startsWith("hang-time-ui/")) {
    dressHangTime();
  }

  return has(CONNECT, id) ? CONNECT[id](el, base) : null;
};

/** The button a control needs beside it, such as the one that raises a toast. */
export const triggerOf = (id: string) => (has(TRIGGERS, id) ? TRIGGERS[id] : null);
