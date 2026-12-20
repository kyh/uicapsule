"use client";

import type { ComponentProps } from "react";
import { useEffect, useReducer } from "react";
import { BloubBot, makeBlock } from "@meowsora/bloub";
import type { ExpressionId, StateId } from "@meowsora/bloub";
import { PlushBot } from "@meowsora/bloub/plush";
import type { PlushCharacterId, PlushState, PlushTransition } from "@meowsora/bloub/plush";
import { cn } from "cn";

type Body = NonNullable<ComponentProps<typeof BloubBot>["shape"]>;

type BloubLook = "flat" | "plush" | "both";

type BloubView = "cast" | "stage" | "chat";

type Gesture = StateId | PlushState;

interface Member {
  body: Body;
  character?: PlushCharacterId;
  color: string;
  expression: ExpressionId;
}

const CAST: readonly Member[] = [
  { body: "ghost", color: "purple", expression: "curious" },
  { body: "squircle", character: "nexo", color: "turquoise", expression: "happy" },
  { body: "triangle", character: "cloe", color: "amber", expression: "excited" },
  { body: "hexagon", character: "vita", color: "red", expression: "surprised" },
  { body: "circle", character: "malu", color: "blue", expression: "attentive" },
  { body: "capsule", character: "yoshi", color: "green", expression: "proud" },
  { body: "cloud", color: "cream", expression: "sleepy" },
  { body: "octopus", color: "pink", expression: "laughing" },
  { body: "droplet", color: "turquoise", expression: "shy" },
  { body: "pebble", color: "orange", expression: "wary" },
  { body: "jellyfish", color: "purple", expression: "confused" },
  { body: "diamond", color: "green", expression: "unimpressed" },
  { body: "pentagon", character: "fred", color: "pink", expression: "angry" },
  { body: "square", color: "amber", expression: "sad" },
];

const STAGE_CAST = CAST.filter((member) => member.character);

const FLAT_GESTURES: readonly StateId[] = [
  "wink",
  "wide",
  "notify",
  "thinking",
  "alert",
  "exclaim",
  "egg",
  "play",
  "orbit",
  "swirl",
  "burst",
  "comet",
  "sleep",
  "hexagon",
];

const PLUSH_GESTURES: readonly PlushState[] = [
  "wink",
  "wide",
  "notify",
  "thinking",
  "asleep",
  "failed",
];

const SHARED_GESTURES: readonly Gesture[] = ["wink", "wide", "notify", "thinking"];

const TO_PLUSH: Partial<Record<Gesture, PlushState>> = {
  alert: "failed",
  burst: "wide",
  comet: "wide",
  egg: "wink",
  exclaim: "wide",
  hexagon: "wink",
  orbit: "thinking",
  play: "wink",
  sleep: "asleep",
  swirl: "wide",
};

const TO_FLAT: Partial<Record<Gesture, StateId>> = {
  asleep: "sleep",
  failed: "alert",
};

const isFlatState = (gesture: Gesture): gesture is StateId =>
  gesture === "idle" || FLAT_GESTURES.some((state) => state === gesture);

const isPlushState = (gesture: Gesture): gesture is PlushState =>
  gesture === "idle" || PLUSH_GESTURES.some((state) => state === gesture);

const flatState = (gesture: Gesture) =>
  isFlatState(gesture) ? gesture : (TO_FLAT[gesture] ?? "idle");

const plushState = (gesture: Gesture) =>
  isPlushState(gesture) ? gesture : (TO_PLUSH[gesture] ?? "wide");

const holdFor = (gesture: Gesture) =>
  isFlatState(gesture) ? Math.min(makeBlock(gesture).duration, 3) : 2.4;

const GESTURES: Record<BloubLook, readonly Gesture[]> = {
  both: SHARED_GESTURES,
  flat: FLAT_GESTURES,
  plush: PLUSH_GESTURES,
};

const CHAT_STATUS: Partial<Record<Gesture, string>> = {
  notify: "1 new message",
  thinking: "Thinking…",
};

const nextSeed = (seed: number) => (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;

const pick = <T,>(seed: number, items: readonly T[]) =>
  items[Math.floor((seed / 4_294_967_296) * items.length)] ?? items[0];

const tintFor = (member: Member, color: string, expression: ExpressionId | "mixed") => ({
  color: color === "mixed" ? member.color : color,
  expression: expression === "mixed" ? member.expression : expression,
});

const FADE =
  "absolute inset-0 transition-[opacity,scale,filter] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]";

interface BloubAvatarOwnProps {
  body?: Body;
  character?: PlushCharacterId;
  color?: string;
  expression?: ExpressionId;
  follow?: boolean;
  gesture?: Gesture;
  label?: string;
  look?: BloubLook;
  paper?: string;
  plush?: boolean;
  size?: number;
  transition?: PlushTransition;
}

type BloubAvatarProps = Omit<ComponentProps<"span">, keyof BloubAvatarOwnProps> &
  BloubAvatarOwnProps;

const BloubAvatar = ({
  body = "circle",
  character,
  className,
  color = "blue",
  expression = "neutral",
  follow = true,
  gesture = "idle",
  label,
  look = "flat",
  paper,
  plush = false,
  size = 96,
  style,
  transition,
  ...props
}: BloubAvatarProps) => {
  const showPlush = look === "plush" || (look === "both" && plush);

  return (
    <span
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
      data-look={showPlush ? "plush" : "flat"}
      data-slot="bloub-avatar"
      style={{ height: size, width: size, ...style }}
      {...props}
    >
      {look !== "plush" && (
        <span className={cn(FADE, showPlush && "scale-75 opacity-0 blur-sm")}>
          <BloubBot
            ariaLabel={label}
            color={color}
            expression={expression}
            follow={follow}
            paper={paper}
            paused={showPlush}
            // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Bloub's own prop name
            shape={body}
            size={size}
            state={flatState(gesture)}
          />
        </span>
      )}
      {look !== "flat" && (
        <span className={cn(FADE, !showPlush && "scale-75 opacity-0 blur-sm")}>
          <PlushBot
            ariaLabel={label}
            character={character}
            color={color}
            expression={character ? undefined : expression}
            follow={follow}
            paused={!showPlush}
            // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Bloub's own prop name
            shape={body}
            size={size}
            state={plushState(gesture)}
            transition={transition}
          />
        </span>
      )}
    </span>
  );
};

interface Act {
  gesture: Gesture;
  until: number;
}

interface CastState {
  acts: readonly (Act | null)[];
  nextCue: number;
  seed: number;
}

type CastAction =
  | { every: number; gestures: readonly Gesture[]; now: number; type: "tick" }
  | { gestures: readonly Gesture[]; index: number; now: number; type: "poke" };

const castReducer = (state: CastState, action: CastAction) => {
  if (action.type === "poke") {
    const seed = nextSeed(state.seed);
    const gesture = pick(seed, action.gestures);

    if (!gesture) {
      return state;
    }

    return {
      ...state,
      acts: state.acts.map((act, index) =>
        index === action.index ? { gesture, until: action.now + holdFor(gesture) * 1000 } : act,
      ),
      seed,
    };
  }

  const acts = state.acts.map((act) => (act && act.until <= action.now ? null : act));
  const settled = acts.some((act, index) => act !== state.acts[index]);

  if (action.every <= 0 || action.now < state.nextCue) {
    return settled ? { ...state, acts } : state;
  }

  const resting = acts.flatMap((act, index) => (act ? [] : [index]));
  const seed = nextSeed(state.seed);
  const target = pick(seed, resting);
  const gestureSeed = nextSeed(seed);
  const gesture = pick(gestureSeed, action.gestures);

  return {
    acts: acts.map((act, index) =>
      index === target && gesture ? { gesture, until: action.now + holdFor(gesture) * 1000 } : act,
    ),
    nextCue: action.now + action.every * 1000,
    seed: gestureSeed,
  };
};

const useStepper = (step: number, hold: number, advance: (from: number) => void) => {
  useEffect(() => {
    const id = window.setTimeout(() => {
      advance(step);
    }, hold * 1000);

    return () => {
      window.clearTimeout(id);
    };
  }, [advance, hold, step]);
};

interface SceneProps {
  color: string;
  expression: ExpressionId | "mixed";
  follow: boolean;
  gestureEvery: number;
  look: BloubLook;
  paper: string;
  plush: boolean;
  size: number;
  transition: PlushTransition;
}

const BloubCast = ({
  color,
  expression,
  follow,
  gestureEvery,
  look,
  paper,
  plush,
  size,
}: SceneProps) => {
  const shown = plush ? "plush" : look;
  const gestures = GESTURES[shown === "both" ? "flat" : shown];

  const [cast, dispatch] = useReducer(castReducer, {
    acts: CAST.map(() => null),
    nextCue: 0,
    seed: 20_261_220,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      dispatch({ every: gestureEvery, gestures, now: performance.now(), type: "tick" });
    }, 100);

    return () => {
      window.clearInterval(id);
    };
  }, [gestureEvery, gestures]);

  return (
    <div
      className="grid w-full max-w-5xl justify-center gap-x-[clamp(0.75rem,3vw,2.5rem)] gap-y-[clamp(0.5rem,2vw,1.5rem)]"
      data-slot="bloub-cast"
      style={{ gridTemplateColumns: `repeat(auto-fit, ${size}px)` }}
    >
      {CAST.map((member, index) => {
        const tint = tintFor(member, color, expression);
        const gesture = cast.acts[index]?.gesture ?? "idle";

        return (
          <button
            aria-label={`${member.body} avatar: ${gesture}`}
            className="cursor-pointer rounded-[30%] outline-hidden transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60 focus-visible:outline-solid active:scale-95"
            key={member.body}
            onClick={() => {
              dispatch({ gestures, index, now: performance.now(), type: "poke" });
            }}
            type="button"
          >
            <BloubAvatar
              aria-hidden
              body={member.body}
              color={tint.color}
              expression={tint.expression}
              follow={follow}
              gesture={gesture}
              look={look}
              paper={paper}
              plush={plush}
              size={size}
            />
          </button>
        );
      })}
    </div>
  );
};

const BloubStage = ({
  color,
  expression,
  follow,
  look,
  paper,
  plush,
  size,
  transition,
}: SceneProps) => {
  const [step, advance] = useReducer(
    (value: number, from: number) => (from === value ? value + 1 : value),
    0,
  );

  const gestures = GESTURES[look];
  const round = Math.floor(step / 2);
  const member = STAGE_CAST[round % STAGE_CAST.length] ?? CAST[0];
  const gesture = step % 2 === 0 ? "idle" : (gestures[round % gestures.length] ?? "wink");
  useStepper(step, gesture === "idle" ? 1.6 : holdFor(gesture) + 0.6, advance);

  if (!member) {
    return null;
  }

  const tint = tintFor(member, color, expression);
  const twins = look === "both" ? ["flat", "plush"] : [look];
  const big = Math.round(size * (look === "both" ? 2 : 2.6));

  return (
    <figure className="flex flex-col items-center gap-6" data-slot="bloub-stage">
      <div className="flex items-center gap-[clamp(1rem,6vw,4rem)]">
        {twins.map((twin) => (
          <BloubAvatar
            body={member.body}
            character={twin === "plush" && look === "plush" ? member.character : undefined}
            color={tint.color}
            expression={tint.expression}
            follow={follow}
            gesture={gesture}
            key={twin}
            label={`${member.character ?? member.body} avatar: ${gesture}`}
            look={twin === "plush" ? "plush" : "flat"}
            paper={paper}
            plush={plush}
            size={big}
            transition={transition}
          />
        ))}
      </div>
      <figcaption className="flex items-baseline gap-3 rounded-full bg-neutral-950/60 px-3.5 py-1.5 font-mono text-sm tracking-tight text-white/50">
        <span className="text-white/85">{gesture}</span>
        <span>{look === "plush" ? member.character : member.body}</span>
      </figcaption>
    </figure>
  );
};

const CHAT_SCRIPT = [
  { gesture: "idle", hold: 1.4, messages: 0 },
  { gesture: "wide", hold: 1.2, messages: 1 },
  { gesture: "thinking", hold: 2.6, messages: 1 },
  { gesture: "wink", hold: 1.8, messages: 2 },
  { gesture: "idle", hold: 1.6, messages: 2 },
  { gesture: "notify", hold: 2.2, messages: 3 },
  { gesture: "idle", hold: 1.4, messages: 3 },
] as const satisfies readonly { gesture: Gesture; hold: number; messages: number }[];

const CHAT_MESSAGES = [
  { from: "you", text: "Can the loading state feel less robotic?" },
  { from: "bloub", text: "Swap the spinner for me. I'll think out loud." },
  { from: "bloub", text: "New idea: I wink when the reply lands." },
] as const;

const BloubChat = ({ color, expression, follow, look, paper, plush, transition }: SceneProps) => {
  const [step, advance] = useReducer(
    (value: number, from: number) => (from === value ? (value + 1) % CHAT_SCRIPT.length : value),
    0,
  );

  const beat = CHAT_SCRIPT[step] ?? CHAT_SCRIPT[0];
  const [member] = CAST;
  useStepper(step, beat.hold, advance);

  if (!member) {
    return null;
  }

  const tint = tintFor(member, color, expression);

  return (
    <div
      className="flex w-[min(100%,26rem)] flex-col gap-4 rounded-[2rem] border border-white/10 bg-neutral-950/75 p-5 text-sm text-white/85 shadow-[0_1px_0_0_rgb(255_255_255/0.06)_inset,0_24px_60px_-20px_rgb(0_0_0/0.6)] backdrop-blur"
      data-slot="bloub-chat"
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <span className="font-medium text-white">Bloub</span>
        <span aria-live="polite" className="text-xs text-white/50">
          {CHAT_STATUS[beat.gesture] ?? "Online"}
        </span>
      </div>
      <div className="flex min-h-56 items-end gap-1">
        <BloubAvatar
          body={member.body}
          className="-mb-3 -ml-3"
          color={tint.color}
          expression={tint.expression}
          follow={follow}
          gesture={beat.gesture}
          label={`Assistant: ${beat.gesture}`}
          look={look}
          paper={paper}
          plush={plush}
          size={72}
          transition={transition}
        />
        <ol className="flex flex-1 flex-col gap-2">
          {CHAT_MESSAGES.slice(0, beat.messages).map((message) => (
            <li
              className={cn(
                "max-w-[85%] rounded-2xl px-3.5 py-2 leading-snug transition-[opacity,translate] duration-300 ease-out starting:translate-y-2 starting:opacity-0",
                message.from === "you"
                  ? "self-end rounded-br-md bg-white text-neutral-900"
                  : "self-start rounded-bl-md bg-white/10",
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

const useSwap = (look: BloubLook, swapEvery: number) => {
  const [plush, toggle] = useReducer((value: boolean) => !value, false);
  useEffect(() => {
    const id = window.setInterval(() => {
      if (look === "both") {
        toggle();
      }
    }, swapEvery * 1000);

    return () => {
      window.clearInterval(id);
    };
  }, [look, swapEvery]);

  return look === "both" && plush;
};

interface BloubAvatarsOwnProps {
  color?: string;
  expression?: ExpressionId | "mixed";
  follow?: boolean;
  gestureEvery?: number;
  look?: BloubLook;
  paper?: string;
  size?: number;
  swapEvery?: number;
  transition?: PlushTransition;
  view?: BloubView;
}

type BloubAvatarsProps = Omit<ComponentProps<"div">, keyof BloubAvatarsOwnProps> &
  BloubAvatarsOwnProps;

const BloubAvatars = ({
  className,
  color = "mixed",
  expression = "mixed",
  follow = true,
  gestureEvery = 0.9,
  look = "both",
  paper = "#f9f9f9",
  size = 112,
  swapEvery = 6,
  transition = "flip",
  view = "cast",
  ...props
}: BloubAvatarsProps) => {
  const plush = useSwap(look, swapEvery);
  const scene = { color, expression, follow, gestureEvery, look, paper, plush, size, transition };

  return (
    <div
      className={cn("flex w-full items-center justify-center", className)}
      data-look={look}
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

export { BloubAvatar, BloubAvatars, CAST };

export type { BloubAvatarProps, BloubAvatarsProps, BloubLook, BloubView, Gesture, Member };
