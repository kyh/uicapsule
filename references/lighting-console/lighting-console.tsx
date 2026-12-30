"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { ComponentProps, CSSProperties, ReactElement } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Tooltip } from "@base-ui/react/tooltip";
import { cn } from "cn";
import { Circle, Minus, Play, Square } from "lucide-react";
import { useMotionValueEvent, useReducedMotion } from "motion/react";
import { DeskButton, deskButtonVariants } from "./desk-button";
import { DeskScreen } from "./desk-screen";
import { Encoder } from "./encoder";
import { Fader } from "./fader";
import { Rig } from "./rig";
import { useDesk } from "./use-desk";
import type { Desk, DeskOptions, DeskPage } from "./use-desk";

const encoders = [
  { color: "#1e3246", dial: "pan", label: "Pan", name: "Pan all heads" },
  { color: "#b59257", dial: "tilt", label: "Tilt", name: "Tilt all heads" },
  { color: "#858585", dial: "zoom", label: "Zoom", name: "Beam width" },
  { color: "#e84a1b", dial: "rate", label: "FX Rate", name: "Movement speed" },
] as const;

const pages: readonly { label: string; name: string; value: DeskPage }[] = [
  { label: "Page 1", name: "Page 1, levels", value: "level" },
  { label: "Page 2", name: "Page 2, gels", value: "gel" },
];

const HINT_CLASS =
  "rounded-sm bg-[#1a1a1a] px-2 py-1 font-[Courier_New,Courier,monospace] text-[11px] text-white transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0";

const Hint = ({ children, text }: { children: ReactElement; text: string }) => (
  <Tooltip.Root>
    <Tooltip.Trigger render={children} />
    <Tooltip.Portal>
      <Tooltip.Positioner sideOffset={9}>
        <Tooltip.Popup className={HINT_CLASS}>{text}</Tooltip.Popup>
      </Tooltip.Positioner>
    </Tooltip.Portal>
  </Tooltip.Root>
);

const Grille = () => (
  <span
    aria-hidden="true"
    className="hidden h-3 w-[60px] bg-[radial-gradient(circle,#444_1px,transparent_1.2px)] bg-size-[5px_5px] md:block"
  />
);

const RoomKeys = ({ desk }: { desk: Desk }) => (
  <div className="flex shrink-0 flex-col justify-between gap-3 md:flex-row md:justify-start">
    <Hint text="Blackout  B">
      <Toggle
        aria-label="Blackout"
        className={deskButtonVariants({ size: "small" })}
        pressed={desk.state.blackout}
        onPressedChange={desk.handleBlackout}
      >
        <Circle className="size-2.5 fill-current" />
      </Toggle>
    </Hint>
    <Hint text="House lights  H">
      <Toggle
        aria-label="House lights"
        className={cn(
          deskButtonVariants({ size: "small" }),
          "data-pressed:translate-y-0 data-pressed:text-[#333] data-pressed:shadow-[0_3px_0_#c2c2c4,0_4px_4px_rgb(0_0_0/0.15)]",
        )}
        pressed={desk.state.look.house > 0.5}
        onPressedChange={desk.handleHouse}
      >
        <Minus className="size-3 stroke-3" />
      </Toggle>
    </Hint>
  </div>
);

const SceneKeys = ({ desk }: { desk: Desk }) => {
  const { armed, loop, running, scene, scenes } = desk.state;

  return (
    <div className="grid grid-cols-8 justify-items-center gap-2 md:grid-cols-4 md:gap-3">
      <ToggleGroup
        aria-label={armed ? "Store this look in a scene" : "Scenes"}
        className="contents"
        value={[String(scene)]}
        onValueChange={([next = String(scene)]) => {
          desk.handleScene(Number(next));
        }}
      >
        {scenes.map(({ name }, index) => (
          <Toggle
            key={name}
            aria-keyshortcuts={String(index + 1)}
            aria-label={`M${index + 1}, ${name}`}
            className={cn(
              deskButtonVariants(),
              armed && "animate-pulse text-(--accent) motion-reduce:animate-none",
            )}
            value={String(index)}
          >
            {`M${index + 1}`}
          </Toggle>
        ))}
      </ToggleGroup>
      <Toggle
        aria-label="Run the cue list"
        className={deskButtonVariants()}
        pressed={running}
        onPressedChange={desk.handleRun}
      >
        <Play className="size-3.5 fill-current" />
      </Toggle>
      <DeskButton aria-label="Stop and hold" onClick={desk.handleStop}>
        <Square className="size-2.5 fill-current" />
      </DeskButton>
      <Toggle
        aria-label="Record into a scene key"
        className={deskButtonVariants()}
        pressed={armed}
        onPressedChange={desk.handleRecord}
      >
        <span>rec</span>
      </Toggle>
      <Toggle
        aria-label="Loop the cue list"
        className={deskButtonVariants()}
        pressed={loop}
        onPressedChange={desk.handleLoop}
      >
        <span>loop</span>
      </Toggle>
    </div>
  );
};

interface LightingConsoleProps extends DeskOptions {
  /** Colour of the pressed keys and the waves on the screen. */
  accent?: string;
  /** Smoke in the air, 0 to 1. */
  haze?: number;
  /** Colour of the lamps in the black keys. */
  led?: string;
  /** Name on the desk's screen. */
  name?: string;
  /** Hides the truss and its beams, leaving the desk on its own. */
  showRig?: boolean;
}

/** An aluminium lighting desk and the rig it drives: every fader, encoder and scene lands on the wall behind. */
export const LightingConsole = ({
  accent = "#e84a1b",
  autorun = false,
  className,
  fade,
  haze = 0.6,
  hold,
  led = "#4af626",
  name = "DMX-FIELD",
  scene,
  scenes,
  showRig = true,
  style,
  ...props
}: LightingConsoleProps & Omit<ComponentProps<"main">, keyof LightingConsoleProps>) => {
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const washRef = useRef<HTMLSpanElement>(null);
  const still = useReducedMotion() ?? false;
  const desk = useDesk({ autorun: autorun && !still, fade, hold, scene, scenes });
  const { state } = desk;
  const { look, output, page } = state;
  const lanes = page === "level" ? output.levels : output.gels;
  const aims = page === "level" ? look.levels : look.gels;

  const theme: CSSProperties & Record<`--${string}`, string> = {
    "--accent": accent,
    "--led": led,
  };

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }

    const key = event.key.toLowerCase();
    const picked = Number(key) - 1;

    if (picked in state.scenes) {
      desk.handleScene(picked);
    } else if (key === "b") {
      desk.handleBlackout(!state.blackout);
    } else if (key === "h") {
      desk.handleHouse(look.house <= 0.5);
    }
  });

  useEffect(() => {
    const root = rootRef.current;

    const listen = (event: KeyboardEvent) => {
      handleKey(event);
    };

    root?.addEventListener("keydown", listen);

    return () => {
      root?.removeEventListener("keydown", listen);
    };
  }, []);

  useMotionValueEvent(output.house, "change", (house) => {
    rootRef.current?.style.setProperty("--house", house.toFixed(3));
  });

  return (
    <main
      data-slot="lighting-console"
      className={cn(
        "relative isolate flex min-h-dvh flex-col bg-[color-mix(in_srgb,#f3f4f6_calc(var(--house)*100%),#08080a)] pb-3 font-sans text-[#333] antialiased select-none [--house:1] md:pb-8",
        className,
      )}
      {...props}
      ref={rootRef}
      style={{ ...theme, ...style }}
    >
      {showRig ? (
        <Rig
          haze={haze}
          output={output}
          stageRef={stageRef}
          onWash={(color) => {
            if (washRef.current) {
              washRef.current.style.backgroundColor = color;
            }
          }}
        />
      ) : null}
      <div className="min-h-[190px] flex-1" ref={stageRef} />
      <Tooltip.Provider delay={500}>
        <Tabs.Root
          aria-label="Lighting desk"
          className="relative mx-auto flex w-[calc(100%-16px)] max-w-[1000px] flex-col gap-4 rounded-xl bg-linear-to-b from-[#e8e8e9] to-[#e2e2e4] p-3.5 shadow-[0_50px_100px_-20px_rgb(0_0_0/0.2),inset_0_1px_0_rgb(255_255_255/0.8),inset_0_-1px_0_rgb(0_0_0/0.1),0_0_0_1px_#ccc] brightness-[calc(0.88+0.12*var(--house))] md:h-[clamp(484px,60dvh,520px)] md:w-[calc(100%-48px)] md:flex-row md:gap-0 md:p-6"
          render={<section />}
          value={page}
          onValueChange={(next: DeskPage) => {
            desk.handlePage(next);
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] mask-linear-[to_bottom,black,transparent_70%] opacity-[calc(0.52*(1-var(--house)))] mix-blend-multiply"
            ref={washRef}
          />
          <div className="contents md:flex md:w-[260px] md:shrink-0 md:flex-col md:justify-between md:gap-5 md:border-r md:border-black/10 md:pr-6 md:shadow-[1px_0_0_rgb(255_255_255/0.5)]">
            <div className="order-1 flex flex-row-reverse gap-3 md:min-h-0 md:flex-1 md:flex-col md:gap-5">
              <Grille />
              <RoomKeys desk={desk} />
              <DeskScreen
                accent={accent}
                className="h-24 min-w-0 flex-1 md:max-h-[150px] md:w-full"
                fading={`M${state.scene + 1} ${state.scenes[state.scene]?.name ?? ""}`}
                name={name}
                note={state.note ?? (state.blackout ? "BLACKOUT" : "UNI:1 ACTIVE")}
                output={output}
              />
            </div>
            <div className="order-4 flex flex-col gap-3 md:gap-5">
              <Tabs.List className="grid grid-cols-2 gap-2">
                {pages.map((entry) => (
                  <Tabs.Tab
                    key={entry.value}
                    aria-label={entry.name}
                    className={cn(deskButtonVariants({ size: "page" }), "uppercase")}
                    value={entry.value}
                  >
                    <span>{entry.label}</span>
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              <SceneKeys desk={desk} />
            </div>
          </div>

          <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-6 md:pl-6">
            <div className="order-2 flex justify-between border-b border-black/5 pb-4 shadow-[0_1px_0_rgb(255_255_255/0.5)] md:justify-start md:gap-6 md:pb-6">
              {encoders.map(({ color, dial, label, name: spoken }) => (
                <Encoder
                  key={dial}
                  color={color}
                  label={label}
                  lane={output[dial]}
                  name={spoken}
                  rest={0.5}
                  value={look[dial]}
                  onLaneChange={(value, smooth) => {
                    desk.handleDial(dial, value, smooth);
                  }}
                />
              ))}
              <Encoder
                className="md:ml-auto"
                color="#eeeeee"
                label="Master"
                lane={output.master}
                name="Grand master"
                rest={1}
                size="small"
                value={state.master}
                onLaneChange={desk.handleMaster}
              />
            </div>
            <Tabs.Panel
              className="order-3 flex h-[232px] gap-0 outline-0 md:h-auto md:min-h-0 md:flex-1 lg:gap-3"
              tabIndex={-1}
              value={page}
            >
              {lanes.map((lane, head) => (
                <Fader
                  key={head}
                  channel={String(head + 1).padStart(2, "0")}
                  held={look.latches[head] ?? false}
                  lane={lane}
                  page={page}
                  value={aims[head] ?? 0}
                  onHeldChange={(held) => {
                    desk.handleLatch(head, held);
                  }}
                  onLaneChange={(value, smooth) => {
                    desk.handleLane(page, head, value, smooth);
                  }}
                />
              ))}
            </Tabs.Panel>
          </div>
        </Tabs.Root>
      </Tooltip.Provider>
    </main>
  );
};
