"use client";

import type { ComponentProps } from "react";
import { useEffect, useReducer, useRef } from "react";
import { ACTIONS, BloubBot } from "@meowsora/bloub-react";
import type {
  ActionId,
  AvatarHandle,
  ColorId,
  ExpressionId,
  MaterialId,
  StateId,
  Theme,
} from "@meowsora/bloub-react";
import { cn } from "cn";

type Body = Extract<ComponentProps<typeof BloubBot>["shape"], string>;

type BloubMaterial = MaterialId | "cycle";

type BloubView = "cast" | "stage" | "chat";

interface Member {
  body: Body;
  color: ColorId;
  expression: ExpressionId;
}

interface Cue {
  action?: ActionId;
  key: number;
  state: StateId;
}

const CAST: readonly Member[] = [
  { body: "ghost", color: "purple", expression: "curious" },
  { body: "cloud", color: "blue", expression: "smile" },
  { body: "triangle", color: "orange", expression: "surprise" },
  { body: "hexagon", color: "turquoise", expression: "firm" },
  { body: "circle", color: "ink", expression: "natural" },
  { body: "flower", color: "amber", expression: "smile" },
  { body: "octopus", color: "pink", expression: "unsure" },
  { body: "squircle", color: "gray", expression: "focus" },
  { body: "droplet", color: "turquoise", expression: "concern" },
  { body: "spark", color: "red", expression: "surprise" },
  { body: "capsule", color: "purple", expression: "drowsy" },
  { body: "pebble", color: "brown", expression: "curious" },
  { body: "diamond", color: "green", expression: "firm" },
  { body: "pentagon", color: "blue", expression: "natural" },
];

const MATERIAL_CYCLE: readonly MaterialId[] = ["flat", "plush", "sticker", "matrix"];

const GESTURES: readonly ActionId[] = ACTIONS.map((action) => action.id);

const MOODS: readonly StateId[] = ["think", "listen", "work", "speak"];

const IDLE: StateId = "idle";

const INK = {
  dark: {
    bubble: "bg-white/10",
    caption: "bg-neutral-950/60 text-white/50",
    focus: "focus-visible:outline-white/60",
    mine: "bg-white text-neutral-900",
    muted: "text-white/60",
    panel:
      "border-white/10 bg-neutral-950 text-white/85 shadow-[0_1px_0_0_rgb(255_255_255/0.06)_inset,0_24px_60px_-20px_rgb(0_0_0/0.6)]",
    rule: "border-white/10",
    strong: "text-white/85",
    title: "text-white",
  },
  light: {
    bubble: "bg-neutral-100",
    caption: "bg-white/70 text-neutral-500",
    focus: "focus-visible:outline-neutral-900/50",
    mine: "bg-neutral-900 text-white",
    muted: "text-neutral-500",
    panel:
      "border-black/10 bg-white text-neutral-800 shadow-[0_1px_2px_rgb(0_0_0/0.06),0_24px_60px_-24px_rgb(0_0_0/0.25)]",
    rule: "border-black/10",
    strong: "text-neutral-900",
    title: "text-neutral-900",
  },
} as const;

const nextSeed = (seed: number) => (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;

const pick = <T,>(seed: number, items: readonly T[]) =>
  items[Math.floor((seed / 4_294_967_296) * items.length)] ?? items[0];

const materialAt = (material: BloubMaterial, round: number) =>
  material === "cycle" ? (MATERIAL_CYCLE[round % MATERIAL_CYCLE.length] ?? "flat") : material;

interface BloubAvatarOwnProps {
  body?: Body;
  brush?: boolean;
  color?: ColorId;
  cue?: Cue;
  expression?: ExpressionId;
  follow?: boolean;
  label?: string;
  material?: MaterialId;
  size?: number;
  theme?: Theme;
}

type BloubAvatarProps = Omit<ComponentProps<"span">, keyof BloubAvatarOwnProps> &
  BloubAvatarOwnProps;

const BloubAvatar = ({
  body = "circle",
  brush = false,
  className,
  color,
  cue,
  expression = "natural",
  follow = true,
  label,
  material = "flat",
  size = 96,
  style,
  theme = "dark",
  ...props
}: BloubAvatarProps) => {
  const handle = useRef<AvatarHandle>(null);
  const action = cue?.action;
  const key = cue?.key;
  const state = cue?.state ?? IDLE;

  useEffect(() => {
    if (action && key !== undefined) {
      handle.current?.play(action);
    }
  }, [action, key]);

  return (
    <span
      aria-label={label}
      className={cn(
        "relative inline-grid shrink-0 place-items-center",
        material === "matrix" &&
          theme === "dark" &&
          "[filter:drop-shadow(0_0_1px_rgb(255_255_255/0.35))_drop-shadow(0_10px_28px_rgb(140_120_255/0.18))]",
        className,
      )}
      data-material={material}
      data-slot="bloub-avatar"
      data-state={state}
      role={label === undefined ? undefined : "img"}
      style={{ height: size, width: size, ...style }}
      {...props}
    >
      <BloubBot
        color={color}
        expression={expression}
        follow={follow}
        material={material === "plush" ? { brush, type: "plush" } : material}
        ref={handle}
        // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Bloub's own prop name
        shape={body}
        size={size}
        state={state}
        theme={theme}
      />
    </span>
  );
};

interface Timed extends Cue {
  until: number;
}

interface CastState {
  cues: readonly Timed[];
  nextCue: number;
  seed: number;
}

type CastAction =
  | { every: number; now: number; type: "tick" }
  | { index: number; now: number; type: "poke" };

const cueFrom = (seed: number, key: number, now: number) => {
  if (seed / 4_294_967_296 < 0.3) {
    return { key, state: pick(seed, MOODS) ?? IDLE, until: now + 3200 };
  }

  return { action: pick(seed, GESTURES), key, state: IDLE, until: now };
};

const castReducer = (state: CastState, action: CastAction) => {
  const cues = state.cues.map((cue) =>
    cue.state !== IDLE && cue.until <= action.now ? { ...cue, state: IDLE } : cue,
  );

  if (action.type === "poke") {
    const seed = nextSeed(state.seed);
    const gesture = pick(seed, GESTURES);

    return {
      ...state,
      cues: cues.map((cue, index) =>
        index === action.index
          ? { action: gesture, key: cue.key + 1, state: IDLE, until: action.now }
          : cue,
      ),
      seed,
    };
  }

  const settled = cues.some((cue, index) => cue !== state.cues[index]);

  if (action.every <= 0 || action.now < state.nextCue) {
    return settled ? { ...state, cues } : state;
  }

  const resting = cues.flatMap((cue, index) => (cue.state === IDLE ? [index] : []));
  const seed = nextSeed(state.seed);
  const target = pick(seed, resting);
  const next = nextSeed(seed);

  return {
    cues: cues.map((cue, index) =>
      index === target ? cueFrom(next, cue.key + 1, action.now) : cue,
    ),
    nextCue: action.now + action.every * 1000,
    seed: next,
  };
};

const useMaterialRound = (material: BloubMaterial, swapEvery: number) => {
  const [round, advance] = useReducer((value: number) => value + 1, 0);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (material === "cycle") {
        advance();
      }
    }, swapEvery * 1000);

    return () => {
      window.clearInterval(id);
    };
  }, [material, swapEvery]);

  return round;
};

const useStagger = (target: MaterialId, delay: number) => {
  const [shown, show] = useReducer((_: MaterialId, next: MaterialId) => next, target);

  useEffect(() => {
    const id = window.setTimeout(() => {
      show(target);
    }, delay);

    return () => {
      window.clearTimeout(id);
    };
  }, [delay, target]);

  return shown;
};

interface SceneProps {
  brush: boolean;
  color: ColorId | "mixed";
  expression: ExpressionId | "mixed";
  follow: boolean;
  gestureEvery: number;
  material: BloubMaterial;
  round: number;
  size: number;
  theme: Theme;
}

interface CastMemberProps {
  cue: Cue;
  index: number;
  member: Member;
  onPoke: (index: number) => void;
  scene: SceneProps;
}

const CastMember = ({ cue, index, member, onPoke, scene }: CastMemberProps) => {
  const material = useStagger(materialAt(scene.material, scene.round), index * 70);

  return (
    <button
      aria-label={`${member.body} avatar: ${cue.action ?? cue.state}`}
      className={cn(
        "cursor-pointer rounded-[30%] outline-hidden transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid active:scale-95",
        INK[scene.theme].focus,
      )}
      onClick={() => {
        onPoke(index);
      }}
      type="button"
    >
      <BloubAvatar
        aria-hidden
        body={member.body}
        brush={scene.brush}
        color={scene.color === "mixed" ? member.color : scene.color}
        cue={cue}
        expression={scene.expression === "mixed" ? member.expression : scene.expression}
        follow={scene.follow}
        material={material}
        size={scene.size}
        theme={scene.theme}
      />
    </button>
  );
};

const MaterialCaption = ({ material, round, theme }: SceneProps) => {
  const current = materialAt(material, round);

  return (
    <p
      aria-live="polite"
      className={cn(
        "flex items-center gap-3 rounded-full px-3.5 py-1.5 font-mono text-sm tracking-tight",
        INK[theme].caption,
      )}
    >
      <span className={INK[theme].strong}>{current}</span>
      {material === "cycle" && (
        <span aria-hidden className="flex gap-1.5">
          {MATERIAL_CYCLE.map((item) => (
            <span
              className={cn(
                "size-1.5 rounded-full bg-current transition-opacity duration-300",
                item === current ? "opacity-100" : "opacity-35",
              )}
              key={item}
            />
          ))}
        </span>
      )}
    </p>
  );
};

const BloubCast = (scene: SceneProps) => {
  const { gestureEvery, size } = scene;

  const [cast, dispatch] = useReducer(castReducer, {
    cues: CAST.map(() => ({ key: 0, state: IDLE, until: 0 })),
    nextCue: 0,
    seed: 20_261_228,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      dispatch({ every: gestureEvery, now: performance.now(), type: "tick" });
    }, 100);

    return () => {
      window.clearInterval(id);
    };
  }, [gestureEvery]);

  return (
    <div className="flex w-full flex-col items-center gap-10" data-slot="bloub-cast">
      <div
        className="flex w-full flex-wrap justify-center"
        style={{
          gap: `${Math.round(size * 0.06)}px ${Math.round(size * 0.12)}px`,
          maxWidth: Math.ceil(size * 8),
        }}
      >
        {CAST.map((member, index) => (
          <CastMember
            cue={cast.cues[index] ?? { key: 0, state: IDLE }}
            index={index}
            key={member.body}
            member={member}
            onPoke={(target) => {
              dispatch({ index: target, now: performance.now(), type: "poke" });
            }}
            scene={scene}
          />
        ))}
      </div>
      <MaterialCaption {...scene} />
    </div>
  );
};

interface Beat {
  action?: ActionId;
  hold: number;
  state: StateId;
}

const STAGE_SCRIPT = [
  { hold: 2.2, state: "idle" },
  { action: "wink", hold: 1.4, state: "idle" },
  { hold: 3, state: "listen" },
  { hold: 3.4, state: "think" },
  { hold: 3, state: "work" },
  { hold: 3.4, state: "speak" },
  { action: "laugh", hold: 1.8, state: "idle" },
  { action: "hop", hold: 1.6, state: "idle" },
  { hold: 3, state: "sleep" },
  { action: "stretch", hold: 2.4, state: "idle" },
] as const satisfies readonly Beat[];

const useScript = <T extends Beat>(script: readonly T[]) => {
  const [step, advance] = useReducer(
    (value: number, from: number) => (from === value ? value + 1 : value),
    0,
  );

  const beat = script[step % script.length] ?? script[0];
  const hold = beat?.hold ?? 1;

  useEffect(() => {
    const id = window.setTimeout(() => {
      advance(step);
    }, hold * 1000);

    return () => {
      window.clearTimeout(id);
    };
  }, [hold, step]);

  return { beat, step };
};

const cueOf = (beat: Beat, step: number) => ({
  action: beat.action,
  key: step,
  state: beat.state,
});

const BloubStage = ({
  brush,
  color,
  expression,
  follow,
  material,
  round,
  size,
  theme,
}: SceneProps) => {
  const { beat, step } = useScript(STAGE_SCRIPT);
  const member = CAST[Math.floor(step / STAGE_SCRIPT.length) % CAST.length] ?? CAST[0];

  if (!beat || !member) {
    return null;
  }

  const cue = cueOf(beat, step);
  const twins = material === "cycle" ? MATERIAL_CYCLE : [materialAt(material, round)];
  const big = Math.round(size * (twins.length > 1 ? 1.9 : 2.6));

  return (
    <figure className="flex flex-col items-center gap-6" data-slot="bloub-stage">
      <div className="flex flex-wrap items-center justify-center gap-[clamp(0.25rem,2vw,1.5rem)]">
        {twins.map((twin) => (
          <div className="flex flex-col items-center gap-3" key={twin}>
            <BloubAvatar
              body={member.body}
              brush={brush}
              color={color === "mixed" ? member.color : color}
              cue={cue}
              expression={expression === "mixed" ? member.expression : expression}
              follow={follow}
              label={`${twin} ${member.body} avatar: ${cue.action ?? cue.state}`}
              material={twin}
              size={big}
              theme={theme}
            />
            {twins.length > 1 && (
              <span
                aria-hidden
                className={cn("font-mono text-xs tracking-tight", INK[theme].muted)}
              >
                {twin}
              </span>
            )}
          </div>
        ))}
      </div>
      <figcaption
        className={cn(
          "flex items-baseline gap-3 rounded-full px-3.5 py-1.5 font-mono text-sm tracking-tight",
          INK[theme].caption,
        )}
      >
        <span className={INK[theme].strong}>{cue.action ?? cue.state}</span>
        <span>{member.body}</span>
      </figcaption>
    </figure>
  );
};

interface ChatBeat extends Beat {
  fade?: boolean;
  messages: number;
  status: string;
}

const CHAT_SCRIPT = [
  { hold: 0.6, messages: 0, state: "idle", status: "Online" },
  { hold: 1, messages: 0, state: "listen", status: "Listening…" },
  { hold: 0.6, messages: 1, state: "listen", status: "Listening…" },
  { hold: 2.8, messages: 1, state: "think", status: "Thinking…" },
  { hold: 2.6, messages: 2, state: "speak", status: "Replying…" },
  { action: "wink", hold: 1.6, messages: 2, state: "idle", status: "Online" },
  { hold: 2.4, messages: 2, state: "work", status: "Working…" },
  { action: "hop", hold: 2.2, messages: 3, state: "idle", status: "Done" },
  { fade: true, hold: 0.4, messages: 3, state: "idle", status: "Done" },
] as const satisfies readonly ChatBeat[];

const CHAT_MESSAGES = [
  { from: "you", text: "Can the loading state feel less robotic?" },
  { from: "bloub", text: "Swap the spinner for me. I'll think out loud." },
  { from: "bloub", text: "Done. I hop when the work lands." },
] as const;

const BloubChat = ({ brush, color, expression, follow, material, round, theme }: SceneProps) => {
  const { beat, step } = useScript(CHAT_SCRIPT);
  const [member] = CAST;

  if (!beat || !member) {
    return null;
  }

  return (
    <div
      className={cn(
        "flex w-[min(100%,26rem)] flex-col gap-4 rounded-[2rem] border p-5 text-sm",
        INK[theme].panel,
      )}
      data-slot="bloub-chat"
    >
      <div className={cn("flex flex-col gap-0.5 border-b pb-4", INK[theme].rule)}>
        <span className={cn("font-medium", INK[theme].title)}>Bloub</span>
        <span aria-live="polite" className={cn("text-[13px]", INK[theme].muted)}>
          {beat.status}
        </span>
      </div>
      <div className="flex min-h-44 items-end gap-3">
        <BloubAvatar
          body={member.body}
          brush={brush}
          className="-mb-4 -ml-3"
          color={color === "mixed" ? member.color : color}
          cue={cueOf(beat, step)}
          expression={expression === "mixed" ? member.expression : expression}
          follow={follow}
          label={`Assistant: ${beat.status}`}
          material={materialAt(material, round)}
          size={88}
          theme={theme}
        />
        <ol
          className={cn(
            "flex flex-1 flex-col gap-2 transition-opacity duration-300",
            "fade" in beat && beat.fade && "opacity-0",
          )}
        >
          {CHAT_MESSAGES.slice(0, beat.messages).map((message) => (
            <li
              className={cn(
                "max-w-[85%] rounded-2xl px-3.5 py-2 leading-snug transition-[opacity,translate] duration-300 ease-out starting:translate-y-2 starting:opacity-0",
                message.from === "you"
                  ? cn("self-end rounded-br-md", INK[theme].mine)
                  : cn("self-start rounded-bl-md", INK[theme].bubble),
              )}
              key={message.text}
            >
              {message.text}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};

interface BloubAvatarsOwnProps {
  brush?: boolean;
  color?: ColorId | "mixed";
  expression?: ExpressionId | "mixed";
  follow?: boolean;
  gestureEvery?: number;
  material?: BloubMaterial;
  size?: number;
  swapEvery?: number;
  theme?: Theme;
  view?: BloubView;
}

type BloubAvatarsProps = Omit<ComponentProps<"div">, keyof BloubAvatarsOwnProps> &
  BloubAvatarsOwnProps;

const BloubAvatars = ({
  brush = false,
  className,
  color = "mixed",
  expression = "mixed",
  follow = true,
  gestureEvery = 0.8,
  material = "cycle",
  size = 136,
  swapEvery = 4,
  theme = "dark",
  view = "cast",
  ...props
}: BloubAvatarsProps) => {
  const round = useMaterialRound(material, swapEvery);
  const scene = { brush, color, expression, follow, gestureEvery, material, round, size, theme };

  return (
    <div
      className={cn("flex w-full items-center justify-center", className)}
      data-material={material}
      data-slot="bloub-avatars"
      data-view={view}
      {...props}
    >
      {view === "cast" && <BloubCast {...scene} />}
      {view === "stage" && <BloubStage {...scene} />}
      {view === "chat" && <BloubChat {...scene} />}
    </div>
  );
};

export { BloubAvatar, BloubAvatars, CAST, MATERIAL_CYCLE };

export type { Body, BloubAvatarProps, BloubAvatarsProps, BloubMaterial, BloubView, Cue, Member };
