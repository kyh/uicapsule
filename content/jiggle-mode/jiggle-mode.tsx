"use client";

import { useMemo, createContext, use, useCallback, useEffect, useRef, useState } from "react";
import type { RefObject, ComponentProps, FC } from "react";
import { useRender } from "@base-ui/react/use-render";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import {
  Activity,
  BookOpen,
  Calculator,
  CalendarDays,
  Camera,
  Clock,
  CloudSun,
  Compass,
  Folder,
  Heart,
  House,
  ListChecks,
  Mail,
  Map,
  MessageCircle,
  Minus,
  Music2,
  NotebookPen,
  Phone,
  Podcast,
  Settings,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

interface AppItem {
  id: string;
  label: string;
  icon: LucideIcon;
  background: string;
}

const APPS: AppItem[] = [
  {
    background: "#b6ed99",
    icon: MessageCircle,
    id: "messages",
    label: "Messages",
  },
  {
    background: "#fff6e8",
    icon: CalendarDays,
    id: "calendar",
    label: "Calendar",
  },
  {
    background: "#ffacbf",
    icon: Camera,
    id: "photos",
    label: "Photos",
  },
  {
    background: "#bcadff",
    icon: Clock,
    id: "clock",
    label: "Clock",
  },
  {
    background: "#ffce66",
    icon: CloudSun,
    id: "weather",
    label: "Weather",
  },
  {
    background: "#89ddf4",
    icon: Map,
    id: "maps",
    label: "Maps",
  },
  {
    background: "#ffd3ac",
    icon: Mail,
    id: "mail",
    label: "Mail",
  },
  {
    background: "#a6edbc",
    icon: NotebookPen,
    id: "notes",
    label: "Notes",
  },
  {
    background: "#ffe178",
    icon: Music2,
    id: "music",
    label: "Music",
  },
  {
    background: "#d2bdff",
    icon: Wallet,
    id: "wallet",
    label: "Wallet",
  },
  {
    background: "#ffaea2",
    icon: Heart,
    id: "health",
    label: "Health",
  },
  {
    background: "#96e6dd",
    icon: Podcast,
    id: "podcasts",
    label: "Podcasts",
  },
  {
    background: "#b6ed99",
    icon: Settings,
    id: "settings",
    label: "Settings",
  },
  {
    background: "#fff6e8",
    icon: Folder,
    id: "files",
    label: "Files",
  },
  {
    background: "#ffacbf",
    icon: Activity,
    id: "fitness",
    label: "Fitness",
  },
  {
    background: "#bcadff",
    icon: ListChecks,
    id: "reminders",
    label: "Reminders",
  },
  {
    background: "#ffce66",
    icon: BookOpen,
    id: "books",
    label: "Books",
  },
  {
    background: "#89ddf4",
    icon: TrendingUp,
    id: "stocks",
    label: "Stocks",
  },
  {
    background: "#ffd3ac",
    icon: Calculator,
    id: "calculator",
    label: "Calculator",
  },
  {
    background: "#a6edbc",
    icon: House,
    id: "home",
    label: "Home",
  },
];

const DOCK: AppItem[] = [
  {
    background: "#ffe178",
    icon: Phone,
    id: "phone",
    label: "Phone",
  },
  {
    background: "#d2bdff",
    icon: Compass,
    id: "safari",
    label: "Safari",
  },
  {
    background: "#ffaea2",
    icon: MessageCircle,
    id: "dock-messages",
    label: "Messages",
  },
  {
    background: "#96e6dd",
    icon: Music2,
    id: "dock-music",
    label: "Music",
  },
];

const COLUMNS = 4;
const DEFAULT_GLOW_COLORS = ["#7051ad", "#5843a2", "#be67ac"] as const;

const GLOWS = [
  { className: "-top-20 -left-24 size-72", strength: 45 },
  { className: "right-[-60px] bottom-24 size-80", strength: 25 },
  { className: "bottom-[-80px] left-[-40px] size-64", strength: 25 },
] as const;

export interface JiggleModeProps {
  /** How many home-screen apps to show, read at mount. */
  appCount?: number;
  /** Wallpaper base color behind the glows. */
  wallpaper?: string;
  /** The three wallpaper glow colors: top left, right, bottom left. */
  glowColors?: readonly [string, string, string];
  /** Base wobble amplitude in degrees; each icon adds up to 60% on top. */
  wobbleAngle?: number;
  /** Base half-period of one wobble in seconds; each icon adds up to 50ms. */
  wobbleDuration?: number;
  /** Hold time in milliseconds before edit mode starts. */
  longPressMs?: number;
  /** Scale of an icon while it is dragged. */
  liftScale?: number;
  showLabels?: boolean;
  showDock?: boolean;
  /** Hint shown outside edit mode; empty hides it. */
  hint?: string;
}

const wobbleSeed = (id: string) => {
  let hash = 0;

  for (const char of id) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 997;
  }

  return hash / 997;
};

const AppIcon: FC<{ app: AppItem }> = ({ app }) => (
  <div
    style={{ background: app.background }}
    className="grid size-14 place-items-center rounded-[17px] border-[2.5px] border-[#241538] text-[#241538] shadow-[inset_0_3px_0_#fff8,inset_0_-5px_0_#40153726,0_4px_0_#1b102c]"
  >
    <app.icon className="size-8 -rotate-6" strokeWidth={2.4} fill="#fff8e8" />
  </div>
);

const JiggleModeContext = createContext<
  | (Pick<
      Required<JiggleModeProps>,
      "hint" | "liftScale" | "showLabels" | "wobbleAngle" | "wobbleDuration"
    > & {
      apps: AppItem[];
      cancelPress: () => void;
      draggingId: string | null;
      editing: boolean;
      gridRef: RefObject<HTMLDivElement | null>;
      jiggling: boolean;
      removeApp: (id: string) => void;
      reorderTo: (id: string, x: number, y: number) => void;
      setDraggingId: (id: string | null) => void;
      setEditing: (editing: boolean) => void;
      startPress: () => void;
    })
  | null
>(null);

const useJiggleMode = () => {
  const context = use(JiggleModeContext);

  if (!context) {
    throw new Error("JiggleMode parts must be used within JiggleMode.");
  }

  return context;
};

export const JiggleMode = ({
  children,
  appCount = APPS.length,
  wallpaper = "#31234e",
  glowColors = DEFAULT_GLOW_COLORS,
  wobbleAngle = 2,
  wobbleDuration = 0.13,
  longPressMs = 450,
  liftScale = 1.14,
  showLabels = true,
  showDock = true,
  hint = "Hold an icon to edit",
  className,
  ...props
}: JiggleModeProps & Omit<ComponentProps<"div">, keyof JiggleModeProps>) => {
  const [order, setOrder] = useState<string[]>(() => APPS.slice(0, appCount).map((app) => app.id));
  const [editing, setEditing] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wallpaperPressWhileEditingRef = useRef(false);
  const reduceMotion = useReducedMotion() ?? false;
  const jiggling = editing && !reduceMotion;

  useEffect(
    () => () => {
      if (pressTimerRef.current !== null && pressTimerRef.current !== 0) {
        clearTimeout(pressTimerRef.current);
      }
    },
    [],
  );

  const startPress = useCallback(() => {
    if (pressTimerRef.current !== null && pressTimerRef.current !== 0) {
      clearTimeout(pressTimerRef.current);
    }

    pressTimerRef.current = setTimeout(() => {
      setEditing(true);
    }, longPressMs);
  }, [longPressMs]);

  const cancelPress = useCallback(() => {
    if (pressTimerRef.current !== null && pressTimerRef.current !== 0) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }, []);

  const removeApp = useCallback((id: string) => {
    setOrder((previous) => previous.filter((entry) => entry !== id));
  }, []);

  const reorderTo = useCallback(
    (id: string, pointX: number, pointY: number) => {
      const grid = gridRef.current;

      if (!grid) {
        return;
      }

      const rect = grid.getBoundingClientRect();
      const cellWidth = rect.width / COLUMNS;
      const rows = Math.ceil(order.length / COLUMNS);
      const cellHeight = rect.height / rows;

      const column = Math.min(
        COLUMNS - 1,
        Math.max(0, Math.floor((pointX - rect.left) / cellWidth)),
      );

      const row = Math.min(rows - 1, Math.max(0, Math.floor((pointY - rect.top) / cellHeight)));
      const target = Math.min(order.length - 1, row * COLUMNS + column);
      const current = order.indexOf(id);

      if (current === -1 || target === current) {
        return;
      }

      setOrder((previous) => {
        const next = previous.filter((entry) => entry !== id);
        next.splice(target, 0, id);

        return next;
      });
    },
    [order],
  );

  const apps = useMemo(
    () =>
      order
        .map((id) => APPS.find((app) => app.id === id))
        .filter((app): app is AppItem => app !== undefined),
    [order],
  );

  const context = useMemo(
    () => ({
      apps,
      cancelPress,
      draggingId,
      editing,
      gridRef,
      hint,
      jiggling,
      liftScale,
      removeApp,
      reorderTo,
      setDraggingId,
      setEditing,
      showLabels,
      startPress,
      wobbleAngle,
      wobbleDuration,
    }),
    [
      apps,
      cancelPress,
      draggingId,
      editing,
      gridRef,
      hint,
      jiggling,
      liftScale,
      removeApp,
      reorderTo,
      setDraggingId,
      setEditing,
      showLabels,
      startPress,
      wobbleAngle,
      wobbleDuration,
    ],
  );

  return (
    <div
      {...props}
      data-slot="jiggle-mode"
      className={cn(
        "relative overflow-hidden w-[352px] h-[633px] text-white rounded-[38px] select-none",
        className,
      )}
    >
      <JiggleModeContext value={context}>
        <div aria-hidden className="absolute inset-0" style={{ backgroundColor: wallpaper }}>
          {GLOWS.map((glow, index) => (
            <div
              key={glow.className}
              className={cn("absolute rounded-full blur-2xl", glow.className)}
              style={{
                backgroundColor: `color-mix(in srgb, ${glowColors[index]} ${glow.strength}%, transparent)`,
              }}
            />
          ))}
        </div>

        <div
          className="absolute inset-0"
          onPointerDown={() => {
            wallpaperPressWhileEditingRef.current = editing;

            if (!editing) {
              startPress();
            }
          }}
          onPointerUp={() => {
            cancelPress();

            if (
              wallpaperPressWhileEditingRef.current &&
              (draggingId === null || draggingId === "")
            ) {
              setEditing(false);
            }

            wallpaperPressWhileEditingRef.current = false;
          }}
          onPointerLeave={() => {
            cancelPress();
            wallpaperPressWhileEditingRef.current = false;
          }}
        />

        {children ?? (
          <>
            <JiggleModeToolbar />
            <JiggleModeGrid />
            {showDock && <JiggleModeDock />}
          </>
        )}
      </JiggleModeContext>
    </div>
  );
};

export const JiggleModeToolbar = ({ className, children, ...props }: ComponentProps<"div">) => {
  const { editing, hint, setEditing, setDraggingId } = useJiggleMode();

  return (
    <div
      {...props}
      data-slot="jiggle-mode-toolbar"
      className={cn(
        "pointer-events-none relative flex h-[52px] items-center justify-between px-8 text-[14px] font-semibold text-white",
        className,
      )}
    >
      {children ?? (
        <>
          <span className="text-white/80">{editing ? "Move or remove" : hint}</span>
          <AnimatePresence>
            {editing && (
              <ButtonPrimitive
                data-slot="jiggle-mode-done"
                type="button"
                key="done"
                onClick={() => {
                  setEditing(false);
                  setDraggingId(null);
                }}
                className="pointer-events-auto rounded-full bg-white/20 px-3.5 py-1 text-[13px] font-semibold text-white backdrop-blur-sm"
                render={
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                  />
                }
              >
                Done
              </ButtonPrimitive>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
};

export const JiggleModeGrid = ({
  className,
  ref,
  render,
  ...props
}: Omit<useRender.ComponentProps<"div">, "children">) => {
  const {
    apps,
    wobbleAngle,
    draggingId,
    editing,
    startPress,
    cancelPress,
    setDraggingId,
    reorderTo,
    jiggling,
    liftScale,
    wobbleDuration,
    removeApp,
    showLabels,
    gridRef,
  } = useJiggleMode();

  return useRender({
    render,
    ref: [gridRef, ref ?? null],
    props: {
      ...props,
      "data-slot": "jiggle-mode-grid",
      className: cn("relative mx-auto mt-3 grid w-[308px] grid-cols-4 gap-y-4", className),
      children: (
        <AnimatePresence mode="popLayout">
          {apps.map((app) => {
            const seed = wobbleSeed(app.id);
            const wobble = wobbleAngle * (1 + seed * 0.6);

            return (
              <motion.div
                key={app.id}
                layout={draggingId !== app.id}
                exit={{ opacity: 0, scale: 0.4 }}
                transition={{ bounce: 0.25, duration: 0.45, type: "spring" }}
                className={cn(
                  "relative flex flex-col items-center",
                  draggingId === app.id ? "z-30" : "z-10",
                )}
              >
                <motion.div
                  layout
                  drag={editing}
                  dragSnapToOrigin
                  dragMomentum={false}
                  dragElastic={0.1}
                  onPointerDown={editing ? undefined : startPress}
                  onPointerUp={cancelPress}
                  onPointerCancel={cancelPress}
                  onDragStart={() => {
                    setDraggingId(app.id);
                  }}
                  onDrag={(_, info) => {
                    reorderTo(app.id, info.point.x, info.point.y);
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                  }}
                  animate={
                    editing
                      ? {
                          rotate: jiggling ? [-wobble, wobble] : 0,
                          scale: draggingId === app.id ? liftScale : 1,
                        }
                      : { rotate: 0, scale: 1 }
                  }
                  transition={
                    editing
                      ? {
                          rotate: jiggling
                            ? {
                                duration: wobbleDuration + seed * 0.05,
                                ease: "easeInOut",
                                repeat: Infinity,
                                repeatType: "mirror",
                              }
                            : { duration: 0.15 },
                          scale: { duration: 0.3, type: "spring" },
                        }
                      : { rotate: { duration: 0.15 } }
                  }
                  whileTap={editing ? undefined : { scale: 0.85 }}
                  style={{ transformOrigin: "center 60%" }}
                  className={cn(
                    "touch-none",
                    editing ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
                  )}
                >
                  <AppIcon app={app} />
                  <AnimatePresence>
                    {editing && draggingId !== app.id && (
                      <ButtonPrimitive
                        data-slot="jiggle-mode-remove"
                        type="button"
                        key="remove"
                        aria-label={`Remove ${app.label}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          removeApp(app.id);
                        }}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                        }}
                        className="absolute -top-1.5 -left-1.5 grid size-5 place-items-center rounded-full bg-neutral-200/95 text-neutral-700 shadow-md"
                        render={
                          <motion.button
                            initial={{ opacity: 0, scale: 0 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0 }}
                            transition={{ bounce: 0.4, duration: 0.3, type: "spring" }}
                          />
                        }
                      >
                        <Minus className="size-3.5" strokeWidth={3} />
                      </ButtonPrimitive>
                    )}
                  </AnimatePresence>
                </motion.div>
                {showLabels && (
                  <span className="mt-1.5 text-[11px] font-medium text-white/90 drop-shadow-sm">
                    {app.label}
                  </span>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      ),
    },
  });
};

export const JiggleModeDock = ({ className, children, ...props }: ComponentProps<"div">) => {
  const { jiggling, wobbleAngle, wobbleDuration } = useJiggleMode();

  return (
    <div
      {...props}
      data-slot="jiggle-mode-dock"
      className={cn("absolute inset-x-3 bottom-3", className)}
    >
      {children ?? (
        <div className="flex items-center justify-around rounded-[30px] bg-black/25 p-3 backdrop-blur-xl">
          {DOCK.map((app) => {
            const seed = wobbleSeed(app.id);

            return (
              <motion.div
                key={app.id}
                animate={
                  jiggling
                    ? { rotate: [-wobbleAngle * (1 + seed / 2), wobbleAngle * (1 + seed / 2)] }
                    : { rotate: 0 }
                }
                transition={
                  jiggling
                    ? {
                        rotate: {
                          duration: wobbleDuration + seed * 0.05,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "mirror",
                        },
                      }
                    : { rotate: { duration: 0.15 } }
                }
                whileTap={{ scale: 0.85 }}
                style={{ transformOrigin: "center 60%" }}
              >
                <AppIcon app={app} />
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
