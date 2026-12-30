"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps, Dispatch, FC, ReactNode, Ref, RefObject } from "react";
import { Button } from "@base-ui/react/button";
import { Input } from "@base-ui/react/input";
import { Menu } from "@base-ui/react/menu";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

import { APP_SIZE, SCREEN } from "./fig-machine";
import type { FigAction, FigApp, FigFile, FigState, FigWindow } from "./fig-machine";
import { usePlaneDrag } from "./use-plane-drag";

export type Phosphor = "amber" | "green" | "white";

const PHOSPHORS: Record<Phosphor, string> = {
  amber: "#ffc46b",
  green: "#8dff9a",
  white: "#ffffff",
};

const glow = (color: string) => ({ "--phosphor": color });

const APPS: { app: FigApp; dot: string; label: string }[] = [
  { app: "system", dot: "bg-[#468CCF]", label: "System" },
  { app: "disk", dot: "bg-[#E57D25]", label: "Disk A" },
  { app: "trash", dot: "bg-[#6d6f73]", label: "Trash" },
  { app: "memo", dot: "bg-[#6d6f73]", label: "Write" },
  { app: "think", dot: "bg-[#6d6f73]", label: "Think" },
];

const TITLES: Record<Exclude<FigApp, "memo">, string> = {
  disk: "Disk A",
  system: "System",
  think: "Think",
  trash: "Trash",
};

const FOCUS =
  "outline-0 focus-visible:outline-[length:--spacing(1)] focus-visible:outline-offset-[--spacing(1)] focus-visible:outline-current";

const ScreenButton = ({ className, ...props }: ComponentProps<typeof Button>) => (
  <Button
    className={cn(
      "cursor-pointer border-[length:--spacing(0.75)] border-current px-4 leading-[1.05] hover:bg-(--screen) hover:text-(--phosphor) data-disabled:pointer-events-none data-disabled:opacity-40",
      FOCUS,
      className,
    )}
    {...props}
  />
);

const Caret = () => {
  const still = useReducedMotion();

  return (
    <motion.span
      animate={{ opacity: still === true ? 1 : [1, 1, 0, 0] }}
      transition={{ duration: 1, ease: "linear", repeat: Infinity, times: [0, 0.5, 0.5, 1] }}
      className="ml-1 inline-block h-9 w-5 bg-current align-[--spacing(-1.5)]"
    />
  );
};

interface MemoProps {
  drafting: boolean;
  inputRef: Ref<HTMLElement>;
  memo: FigFile;
  onEdit: (text: string) => void;
}

const Memo = ({ drafting, inputRef, memo, onEdit }: MemoProps) => {
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scroller.current;

    if (element && drafting && memo.text !== "") {
      element.scrollTop = element.scrollHeight;
    }
  }, [drafting, memo.text]);

  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
      <div className="group/memo relative min-h-full">
        <p aria-hidden className="wrap-anywhere whitespace-pre-wrap">
          {memo.text}
          <span className="group-focus-within/memo:hidden">
            <Caret />
          </span>
          <span className="hidden group-focus-within/memo:inline">&#8203;</span>
        </p>
        <Input
          ref={inputRef}
          aria-label={`Memo ${memo.name}`}
          autoCapitalize="sentences"
          autoComplete="off"
          data-slot="fig-memo"
          render={<textarea spellCheck={false} />}
          value={memo.text}
          onValueChange={onEdit}
          className="absolute inset-0 size-full cursor-text select-text resize-none overflow-hidden wrap-anywhere whitespace-pre-wrap text-transparent caret-(--screen) outline-0 selection:bg-(--screen)/25"
        />
      </div>
    </div>
  );
};

const FileRow = ({ children, ...props }: ComponentProps<typeof Button>) => (
  <Button
    className={cn(
      "flex w-full cursor-pointer items-center gap-4 px-2 text-left hover:bg-(--screen) hover:text-(--phosphor)",
      FOCUS,
    )}
    {...props}
  >
    <span
      aria-hidden
      className="h-7 w-5.5 shrink-0 border-[length:--spacing(0.75)] border-current"
    />
    {children}
  </Button>
);

export interface FigSpec {
  label: string;
  value: string;
}

interface BodyProps {
  dispatch: Dispatch<FigAction>;
  files: FigFile[];
  specs: FigSpec[];
  state: FigState;
  thoughts: string[];
}

const Reading = ({ children }: { children: ReactNode }) => {
  const still = useReducedMotion() ?? false;
  const delay = still ? 0 : 1.15;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <motion.p
        aria-hidden
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ delay, duration: 0 }}
        className="pointer-events-none absolute"
      >
        Reading drive A
        <Caret />
      </motion.p>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay, duration: 0 }}
        className="flex min-h-0 flex-1 flex-col"
      >
        {children}
      </motion.div>
    </div>
  );
};

const DiskBody = ({ dispatch, files, state }: BodyProps) =>
  state.disk ? (
    <Reading>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
        {files.map((file) => (
          <FileRow
            key={file.name}
            onClick={() => {
              dispatch({ file, type: "open-file" });
            }}
          >
            {file.name}
          </FileRow>
        ))}
      </div>
      <div className="flex justify-between">
        <span>{`${files.length} files`}</span>
        <ScreenButton
          onClick={() => {
            dispatch({ inserted: false, type: "disk" });
          }}
        >
          Eject
        </ScreenButton>
      </div>
    </Reading>
  ) : (
    <div className="flex flex-1 flex-col items-start justify-between">
      <p>No disk in drive A.</p>
      <ScreenButton
        onClick={() => {
          dispatch({ inserted: true, type: "disk" });
        }}
      >
        Insert
      </ScreenButton>
    </div>
  );

const SystemBody = ({ specs }: BodyProps) => (
  <dl className="grid grid-cols-[auto_1fr] gap-x-6 leading-[1.15]">
    {specs.map(({ label, value }) => (
      <div key={label} className="contents">
        <dt className="opacity-60">{label}</dt>
        <dd className="truncate">{value}</dd>
      </div>
    ))}
  </dl>
);

const ThinkBody = ({ dispatch, state, thoughts }: BodyProps) => {
  const thought = thoughts[(state.thought + thoughts.length - 1) % Math.max(1, thoughts.length)];

  return (
    <>
      <div key={state.thought} className="relative flex-1">
        <motion.p
          aria-hidden
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ delay: 0.9, duration: 0 }}
          className="absolute"
        >
          Thinking
          <Caret />
        </motion.p>
        <motion.p
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9, duration: 0 }}
        >
          {thought ?? "Nothing comes to mind."}
        </motion.p>
      </div>
      <ScreenButton
        className="self-start"
        onClick={() => {
          dispatch({ type: "think" });
        }}
      >
        Again
      </ScreenButton>
    </>
  );
};

const TrashBody = ({ dispatch, state }: BodyProps) => (
  <>
    <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
      {state.trash.length > 0 ? (
        state.trash.map((file) => (
          <FileRow
            key={file.name}
            aria-label={`Restore ${file.name}`}
            onClick={() => {
              dispatch({ file, type: "restore" });
            }}
          >
            {file.name}
          </FileRow>
        ))
      ) : (
        <p>Trash is empty.</p>
      )}
    </div>
    <ScreenButton
      className="self-start"
      disabled={state.trash.length === 0}
      onClick={() => {
        dispatch({ type: "empty-trash" });
      }}
    >
      Empty
    </ScreenButton>
  </>
);

const BODIES: Record<Exclude<FigApp, "memo">, FC<BodyProps>> = {
  disk: DiskBody,
  system: SystemBody,
  think: ThinkBody,
  trash: TrashBody,
};

interface FigMenuProps {
  name: string;
  onAbout: () => void;
  onDraft: () => void;
  onNewMemo: () => void;
  onToggleDisk: () => void;
  screen: RefObject<HTMLElement | null>;
  toggleDiskLabel: string;
}

const MENU_ITEM =
  "cursor-pointer px-4 outline-0 data-highlighted:bg-(--screen) data-highlighted:text-(--phosphor)";

const FigMenu = ({
  name,
  onAbout,
  onDraft,
  onNewMemo,
  onToggleDisk,
  screen,
  toggleDiskLabel,
}: FigMenuProps) => (
  <Menu.Root modal={false}>
    <Menu.Trigger
      className={cn(
        "absolute top-0 left-71 cursor-pointer px-2 opacity-80 hover:opacity-100 data-popup-open:bg-(--phosphor) data-popup-open:text-(--screen) data-popup-open:opacity-100",
        FOCUS,
      )}
    >
      {name}
    </Menu.Trigger>
    <Menu.Portal container={screen}>
      <Menu.Positioner
        className="z-20"
        style={{
          left: "calc(var(--spacing) * 71)",
          position: "absolute",
          top: "calc(var(--spacing) * 12)",
          transform: "none",
        }}
      >
        <Menu.Popup className="w-90 bg-(--phosphor) py-2 text-(--screen) shadow-[--spacing(2)_--spacing(2)_0_rgb(0_0_0/0.5)] outline-0">
          <Menu.Item className={MENU_ITEM} onClick={onNewMemo}>
            New memo
          </Menu.Item>
          <Menu.Item className={MENU_ITEM} onClick={onDraft}>
            Draft a memo
          </Menu.Item>
          <Menu.Item className={MENU_ITEM} onClick={onToggleDisk}>
            {toggleDiskLabel}
          </Menu.Item>
          <Menu.Item className={MENU_ITEM} onClick={onAbout}>
            About
          </Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
);

interface FigFrameProps {
  children: ReactNode;
  depth: number;
  front: boolean;
  item: FigWindow;
  onClose: () => void;
  onFront: () => void;
  onGrabChange: (grabbed: boolean) => void;
  onMove: (x: number, y: number) => void;
  screen: RefObject<HTMLElement | null>;
  title: string;
}

const FigFrame = ({
  children,
  depth,
  front,
  item,
  onClose,
  onFront,
  onGrabChange,
  onMove,
  screen,
  title,
}: FigFrameProps) => {
  const startDrag = usePlaneDrag(screen, SCREEN.width);
  const size = APP_SIZE[item.app];

  return (
    <section
      aria-label={title}
      data-front={front || undefined}
      data-slot="fig-window"
      onPointerDown={onFront}
      className="absolute top-0 left-0 flex flex-col rounded-[--spacing(2)] bg-(--phosphor) p-5 pt-3 text-(--screen) shadow-[0_0_0_--spacing(1)_var(--screen),--spacing(3)_--spacing(3)_0_rgb(0_0_0/0.55)]"
      style={{
        height: `calc(var(--spacing) * ${size.height})`,
        transform: `translate(calc(var(--spacing) * ${item.x}), calc(var(--spacing) * ${item.y}))`,
        width: `calc(var(--spacing) * ${size.width})`,
        zIndex: depth,
      }}
    >
      <header
        onPointerDown={(event) => {
          const { x, y } = item;
          startDrag(event, {
            onEnd: () => {
              onGrabChange(false);
            },
            onMove: (offset) => {
              onMove(x + offset.x, y + offset.y);
            },
            onStart: () => {
              onGrabChange(true);
            },
          });
        }}
        className="mb-3 flex shrink-0 cursor-grab touch-none justify-between border-b-[length:--spacing(1)] border-dotted border-current font-bold active:cursor-grabbing"
      >
        <h3 className="truncate">{title}</h3>
        <Button
          aria-label={`Close ${title}`}
          onClick={onClose}
          className={cn("relative cursor-pointer after:absolute after:-inset-4", FOCUS)}
        >
          [x]
        </Button>
      </header>
      {children}
    </section>
  );
};

interface FigOSProps extends BodyProps {
  memoRef: Ref<HTMLElement>;
  name: string;
  onDraft: () => void;
  onGrabChange: (grabbed: boolean) => void;
  phosphor: Phosphor;
  scanlines: number;
}

export const FigOS = ({
  memoRef,
  name,
  onDraft,
  onGrabChange,
  phosphor,
  scanlines,
  ...body
}: FigOSProps) => {
  const screen = useRef<HTMLDivElement>(null);
  const { dispatch, state } = body;
  const front = state.windows.at(-1)?.app;

  const stacked = state.windows
    .map((item, depth) => ({ depth, item }))
    .toSorted((a, b) => a.item.app.localeCompare(b.item.app));

  return (
    <div
      data-slot="fig-os"
      style={{ ...glow(PHOSPHORS[phosphor]), color: "var(--phosphor)" }}
      className="absolute inset-0 overflow-hidden rounded-[40%/10%] bg-(--screen) font-[VT323,ui-monospace,monospace] text-[length:--spacing(11.5)] leading-none shadow-[inset_0_0_--spacing(20)_#000] [--screen:#222529]"
    >
      <motion.div
        initial={{ opacity: 0, scaleY: 0.01 }}
        animate={{ opacity: 1, scaleY: 1 }}
        transition={{ delay: 0.25, duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
        className="absolute inset-0 isolate"
      >
        <div ref={screen} className="absolute inset-x-16 inset-y-14 text-shadow-none">
          <ul className="absolute inset-y-4 left-0 flex w-64 flex-col gap-3.5 border-r-[length:--spacing(1)] border-(--phosphor)/25 pt-8">
            {APPS.map(({ app, dot, label }) => (
              <li key={app}>
                <Button
                  data-active={app === front || undefined}
                  onClick={() => {
                    dispatch(app === "think" ? { type: "think" } : { app, type: "open" });
                  }}
                  className={cn(
                    "relative flex cursor-pointer items-center gap-4 px-2 opacity-75 before:absolute before:-inset-x-2 before:-inset-y-1.5 hover:opacity-100 data-active:opacity-100",
                    FOCUS,
                  )}
                >
                  <span aria-hidden className={cn("size-8 rounded-full", dot)} />
                  {label}
                </Button>
              </li>
            ))}
          </ul>
          <FigMenu
            name={name}
            screen={screen}
            toggleDiskLabel={state.disk ? "Eject disk" : "Insert disk"}
            onAbout={() => {
              dispatch({ app: "system", type: "open" });
            }}
            onDraft={onDraft}
            onNewMemo={() => {
              dispatch({ type: "new-memo" });
            }}
            onToggleDisk={() => {
              dispatch({ inserted: !state.disk, type: "disk" });
            }}
          />
          {stacked.map(({ depth, item }) => {
            const { app } = item;
            const Body = app === "memo" ? null : BODIES[app];

            return (
              <FigFrame
                key={app}
                depth={depth}
                front={app === front}
                item={item}
                screen={screen}
                title={app === "memo" ? state.memo.name : TITLES[app]}
                onClose={() => {
                  dispatch({ app, type: "close" });
                }}
                onFront={() => {
                  if (app !== front) {
                    dispatch({ app, type: "open" });
                  }
                }}
                onGrabChange={onGrabChange}
                onMove={(x, y) => {
                  dispatch({ app, type: "move", x, y });
                }}
              >
                {Body ? (
                  <Body {...body} />
                ) : (
                  <Memo
                    drafting={state.draft !== null}
                    inputRef={memoRef}
                    memo={state.memo}
                    onEdit={(text) => {
                      dispatch({ text, type: "edit" });
                    }}
                  />
                )}
              </FigFrame>
            );
          })}
        </div>
      </motion.div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(18_16_16/0)_50%,rgb(0_0_0/0.25)_50%)] bg-size-[100%_max(2px,--spacing(2))]"
        style={{ opacity: scanlines }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgb(255_255_255/0.1),transparent_32%)] shadow-[inset_0_0_--spacing(20)_#000]"
      />
    </div>
  );
};
