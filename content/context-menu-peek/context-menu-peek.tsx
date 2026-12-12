"use client";

import { useMemo, createContext, use, useCallback, useEffect, useRef, useState } from "react";
import type { RefObject, ComponentProps } from "react";
import { useRender } from "@base-ui/react/use-render";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Copy, Pin, Reply, Trash2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { cn } from "cn";

interface Message {
  id: string;
  text: string;
  sent: boolean;
}

const MESSAGES: Message[] = [
  { id: "a", sent: false, text: "I got the scans back!" },
  { id: "b", sent: true, text: "Even the ones from the booth?" },
  { id: "c", sent: false, text: "film" },
  { id: "d", sent: true, text: "Ha, the last one" },
  { id: "e", sent: false, text: "I’m framing it." },
];

interface ActiveBubble {
  id: string;
  menuAbove: boolean;
}

interface MenuAction {
  id: string;
  label: string;
  icon: LucideIcon;
  destructive?: boolean;
}

const MENU_ACTIONS: MenuAction[] = [
  { icon: Reply, id: "reply", label: "Reply" },
  { icon: Copy, id: "copy", label: "Copy" },
  { icon: Pin, id: "pin", label: "Pin" },
  { destructive: true, icon: Trash2, id: "delete", label: "Delete" },
];

export interface ContextMenuPeekProps {
  /** Hold time before the menu opens, in milliseconds. */
  longPressMs?: number;
  /** Backdrop blur behind the lifted bubble, in pixels. */
  blur?: number;
  /** Backdrop dimming, 0 to 1. */
  dim?: number;
  /** Scale of the pressed bubble. */
  lift?: number;
  /** Spring bounce of the menu. */
  menuBounce?: number;
  /** Spring duration of the menu, in seconds. */
  menuDuration?: number;
  sentColor?: string;
  receivedColor?: string;
  contactName?: string;
  /** Hint shown while nothing is held; empty hides it. */
  hint?: string;
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

const channelToLinear = (channel: number) => {
  const value = channel / 255;

  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const inkOn = (background: string) => {
  const hex = /^#(?<hex>[\da-f]{3}|[\da-f]{6})$/iu.exec(background)?.groups?.hex;

  if (hex === undefined) {
    return "#ffffff";
  }

  const full = hex.length === 3 ? hex.replaceAll(/./gu, "$&$&") : hex;

  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((start) =>
    channelToLinear(Number.parseInt(full.slice(start, start + 2), 16)),
  );

  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#1c1c1e" : "#ffffff";
};

interface MessageMenuProps {
  anchor: HTMLDivElement | null;
  open: boolean;
  sent: boolean;
  menuAbove: boolean;
  menuBounce: number;
  menuDuration: number;
  onDismiss: () => void;
}

const MessageMenu = ({
  anchor,
  open,
  sent,
  menuAbove,
  menuBounce,
  menuDuration,
  onDismiss,
}: MessageMenuProps) => (
  <MenuPrimitive.Root
    modal={false}
    onOpenChange={(next) => {
      if (!next) {
        onDismiss();
      }
    }}
    open={open}
  >
    <AnimatePresence>
      {open && anchor ? (
        <MenuPrimitive.Portal container={anchor} key="menu" keepMounted>
          <MenuPrimitive.Positioner
            align={sent ? "end" : "start"}
            anchor={anchor}
            className="z-40"
            collisionAvoidance={{ align: "none", side: "none" }}
            side={menuAbove ? "top" : "bottom"}
            sideOffset={8}
          >
            <MenuPrimitive.Popup
              aria-label="Message actions"
              data-slot="context-menu-peek-menu"
              render={
                <motion.div
                  key="menu"
                  initial={{ opacity: 0, scale: 0.3, y: menuAbove ? 8 : -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.3, y: menuAbove ? 8 : -8 }}
                  transition={{
                    bounce: menuBounce,
                    delay: 0.05,
                    duration: menuDuration,
                    type: "spring",
                  }}
                  style={{
                    transformOrigin: `${menuAbove ? "bottom" : "top"} ${sent ? "right" : "left"}`,
                  }}
                  className="w-56 overflow-hidden rounded-2xl bg-white/95 shadow-[0_8px_36px_#1c163126] ring-1 ring-black/5 outline-none backdrop-blur-xl"
                />
              }
            >
              {MENU_ACTIONS.map((action, index) => (
                <MenuPrimitive.Item
                  key={action.id}
                  data-slot="context-menu-peek-item"
                  onClick={onDismiss}
                  className={cn(
                    "flex w-full items-center justify-between px-4 py-2.5 text-[14px] outline-none transition-colors hover:bg-black/5 data-highlighted:bg-black/5",
                    action.destructive === true ? "text-red-600" : "text-[#27232b]",
                    index > 0 ? "border-t border-black/10" : "",
                    action.destructive === true ? "border-t-[6px] border-black/5" : "",
                  )}
                >
                  {action.label}
                  <action.icon className="size-4 opacity-70" />
                </MenuPrimitive.Item>
              ))}
            </MenuPrimitive.Popup>
          </MenuPrimitive.Positioner>
        </MenuPrimitive.Portal>
      ) : null}
    </AnimatePresence>
  </MenuPrimitive.Root>
);

const ContextMenuPeekContext = createContext<
  | (Pick<
      Required<ContextMenuPeekProps>,
      "contactName" | "lift" | "menuBounce" | "menuDuration" | "receivedColor" | "sentColor"
    > & {
      active: ActiveBubble | null;
      cancelPress: () => void;
      dismiss: () => void;
      receivedInk: string;
      registerWrap: (id: string, node: HTMLDivElement | null) => void;
      sentInk: string;
      setActive: (bubble: ActiveBubble) => void;
      startPress: (id: string, bubble: HTMLElement) => void;
      threadRef: RefObject<HTMLDivElement | null>;
      wraps: Record<string, HTMLDivElement>;
    })
  | null
>(null);

const useContextMenuPeek = () => {
  const context = use(ContextMenuPeekContext);

  if (!context) {
    throw new Error("ContextMenuPeek parts must be used within ContextMenuPeek.");
  }

  return context;
};

export const ContextMenuPeek = ({
  children,
  longPressMs = 400,
  blur = 14,
  dim = 0.45,
  lift = 1.04,
  menuBounce = 0.3,
  menuDuration = 0.42,
  sentColor = "#4759d8",
  receivedColor = "#e9e8e4",
  contactName = "Mika",
  hint = "Hold a message for options",
  className,
  ...props
}: ContextMenuPeekProps & Omit<ComponentProps<"div">, keyof ContextMenuPeekProps>) => {
  const [active, setActive] = useState<ActiveBubble | null>(null);
  const sentInk = inkOn(sentColor);
  const receivedInk = inkOn(receivedColor);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (pressTimerRef.current !== null && pressTimerRef.current !== 0) {
        clearTimeout(pressTimerRef.current);
      }
    },
    [],
  );

  const startPress = useCallback(
    (id: string, bubble: HTMLElement) => {
      if (pressTimerRef.current !== null && pressTimerRef.current !== 0) {
        clearTimeout(pressTimerRef.current);
      }

      pressTimerRef.current = setTimeout(() => {
        const thread = threadRef.current?.getBoundingClientRect();
        const rect = bubble.getBoundingClientRect();
        const menuAbove = thread ? rect.top - thread.top > thread.height / 2 : false;
        setActive({ id, menuAbove });
      }, longPressMs);
    },
    [longPressMs],
  );

  const cancelPress = useCallback(() => {
    if (pressTimerRef.current !== null && pressTimerRef.current !== 0) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }, []);

  const dismiss = useCallback(() => {
    setActive(null);
  }, []);

  const [wraps, setWraps] = useState<Record<string, HTMLDivElement>>({});

  const registerWrap = useCallback((id: string, node: HTMLDivElement | null) => {
    setWraps((current) => {
      if (node === null || current[id] === node) {
        return current;
      }

      return { ...current, [id]: node };
    });
  }, []);

  const context = useMemo(
    () => ({
      active,
      cancelPress,
      contactName,
      dismiss,
      lift,
      menuBounce,
      menuDuration,
      receivedColor,
      receivedInk,
      registerWrap,
      sentColor,
      sentInk,
      setActive,
      startPress,
      threadRef,
      wraps,
    }),
    [
      active,
      cancelPress,
      contactName,
      dismiss,
      lift,
      menuBounce,
      menuDuration,
      receivedColor,
      receivedInk,
      registerWrap,
      sentColor,
      sentInk,
      setActive,
      startPress,
      threadRef,
      wraps,
    ],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        {...props}
        data-slot="context-menu-peek"
        className={cn("relative h-[540px] w-[420px]", className)}
      >
        <ContextMenuPeekContext value={context}>
          {children ?? (
            <>
              <ContextMenuPeekContact />
              <ContextMenuPeekThread />
            </>
          )}

          <AnimatePresence>
            {active && (
              <motion.div
                key="backdrop"
                initial={{ backdropFilter: "blur(0px)", opacity: 0 }}
                animate={{ backdropFilter: `blur(${blur}px)`, opacity: 1 }}
                exit={{ backdropFilter: "blur(0px)", opacity: 0 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                onClick={dismiss}
                onPointerDown={cancelPress}
                style={{ backgroundColor: `rgb(226 225 221 / ${dim})` }}
                className="absolute -inset-20 z-30 [mask-image:radial-gradient(ellipse,black_50%,transparent_72%)]"
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {!active && hint !== "" && (
              <motion.p
                key="hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { delay: 1 } }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-x-0 bottom-8 z-10 text-center text-[11px] text-[#676560]"
              >
                {hint}
              </motion.p>
            )}
          </AnimatePresence>
        </ContextMenuPeekContext>
      </div>
    </MotionConfig>
  );
};

export const ContextMenuPeekContact = ({
  className,
  children,
  ...props
}: ComponentProps<"div">) => {
  const { contactName } = useContextMenuPeek();

  return (
    <div
      {...props}
      data-slot="context-menu-peek-contact"
      className={cn(
        "flex items-center gap-2 px-4 pt-20 text-sm font-medium text-[#605e67]",
        className,
      )}
    >
      {children ?? (
        <>
          <span className="grid size-9 place-items-center rounded-full bg-[#ffce80] text-[#602b00]">
            {initialsOf(contactName)}
          </span>
          {contactName}
        </>
      )}
    </div>
  );
};

export const ContextMenuPeekThread = ({
  className,
  ref,
  render,
  ...props
}: Omit<useRender.ComponentProps<"div">, "children">) => {
  const {
    threadRef,
    active,
    registerWrap,
    setActive,
    cancelPress,
    startPress,
    lift,
    sentColor,
    sentInk,
    receivedColor,
    receivedInk,
    wraps,
    menuBounce,
    menuDuration,
    dismiss,
  } = useContextMenuPeek();

  return useRender({
    render,
    ref: [threadRef, ref ?? null],
    props: {
      ...props,
      "data-slot": "context-menu-peek-thread",
      className: cn(
        "absolute inset-x-0 top-[76px] bottom-[64px] flex flex-col justify-end gap-2 px-4 pb-3",
        className,
      ),
      children: MESSAGES.map((message) => {
        const isActive = active?.id === message.id;
        const menuAbove = isActive && active.menuAbove;

        return (
          <div
            key={message.id}
            className={cn("flex", message.sent ? "justify-end" : "justify-start")}
          >
            <div
              className={cn("relative", isActive ? "z-40" : "z-0")}
              ref={(node) => {
                registerWrap(message.id, node);
              }}
            >
              <ButtonPrimitive
                data-slot="context-menu-peek-message"
                type="button"
                aria-haspopup="menu"
                aria-expanded={isActive}
                onClick={(event) => {
                  if (event.detail === 0) {
                    setActive({
                      id: message.id,
                      menuAbove: message.id === "e" || message.id === "d",
                    });
                  }
                }}
                onPointerCancel={cancelPress}
                onContextMenu={(event) => {
                  event.preventDefault();
                  cancelPress();
                  setActive({
                    id: message.id,
                    menuAbove: message.id === "e" || message.id === "d",
                  });
                }}
                onPointerDown={(event) => {
                  startPress(message.id, event.currentTarget);
                }}
                onPointerUp={cancelPress}
                onPointerLeave={cancelPress}
                style={
                  message.sent
                    ? { backgroundColor: sentColor, color: sentInk }
                    : { backgroundColor: receivedColor, color: receivedInk }
                }
                className={cn(
                  "max-w-[292px] cursor-pointer rounded-[21px] text-left text-[16px] leading-snug select-none",
                  message.sent ? "rounded-br-md" : "rounded-bl-md",
                  message.id === "c" ? "p-1" : "px-4 py-2.5",
                  isActive ? "shadow-2xl shadow-black/60" : "",
                )}
                render={
                  <motion.button
                    animate={isActive ? { scale: lift, y: -2 } : { scale: 1, y: 0 }}
                    transition={{ bounce: 0.55, duration: 0.35, type: "spring" }}
                  />
                }
              >
                {message.id === "c" ? (
                  <span
                    aria-label="Photo booth strip"
                    className="flex -rotate-3 gap-1 rounded-xl bg-[#232127] p-1.5"
                  >
                    {["#ffb6b6", "#c4b5ff", "#ffd482"].map((bg, n) => (
                      <svg
                        aria-hidden
                        key={bg}
                        viewBox="0 0 80 96"
                        className="w-20 rounded-md"
                        style={{ background: bg }}
                      >
                        <g transform={`rotate(${n * 18 - 20} 40 50)`}>
                          <ellipse cx="40" cy="88" rx="26" ry="49" fill="#fff8df" />
                          <path fill="#fff8df" d="M14 55L14 20L42 42L67 21L66 58Z" />
                          <circle cx="30" cy="56" r="3" />
                          <circle cx="51" cy="56" r="3" />
                          <ellipse cx="40" cy="63" rx="5" ry={3 + n * 3} fill="#6c3636" />
                          {n === 2 && <path stroke="#252327" strokeWidth="10" d="M20 55H60" />}
                        </g>
                      </svg>
                    ))}
                  </span>
                ) : (
                  message.text
                )}
              </ButtonPrimitive>

              <MessageMenu
                anchor={wraps[message.id] ?? null}
                menuAbove={menuAbove}
                menuBounce={menuBounce}
                menuDuration={menuDuration}
                onDismiss={dismiss}
                open={isActive}
                sent={message.sent}
              />
            </div>
          </div>
        );
      }),
    },
  });
};
