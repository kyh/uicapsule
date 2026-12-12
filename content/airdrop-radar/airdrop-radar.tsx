"use client";

import { useMemo, createContext, use, useCallback, useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { Check, Wifi } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

interface Person {
  id: string;
  name: string;
  initials: string;
  gradient: string;
  x: number;
  y: number;
}

const PEOPLE: Person[] = [
  {
    gradient: "from-[#60a5fa] to-[#2563eb]",
    id: "riley",
    initials: "RC",
    name: "Riley",
    x: -110,
    y: -108,
  },
  {
    gradient: "from-[#f0a58f] to-[#c76b52]",
    id: "nova",
    initials: "NV",
    name: "Nova",
    x: 136,
    y: -71,
  },
  {
    gradient: "from-[#a78bfa] to-[#7c3aed]",
    id: "mia",
    initials: "MT",
    name: "Mia",
    x: 100,
    y: 119,
  },
  {
    gradient: "from-[#34d399] to-[#059669]",
    id: "sam",
    initials: "SO",
    name: "Sam",
    x: -137,
    y: 79,
  },
];

type SendPhase = "sending" | "sent";

type SendState = { id: string; phase: SendPhase } | null;

const PHASE_LABEL: Record<SendPhase, string> = { sending: "Sending…", sent: "Sent" };

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

const statusFor = (phase: SendPhase, photoCount: number) =>
  phase === "sending" ? `Sending ${plural(photoCount, "photo")}…` : "Delivered";

const nearbyLabel = (count: number) => `${count} ${count === 1 ? "person" : "people"} nearby`;

const RING_CIRCUMFERENCE = 2 * Math.PI * 30;

interface AirdropRadarProps {
  /** How many nearby people surface on the radar, 1 to 4. */
  peopleCount?: number;
  /** Concentric pulses in flight at once. */
  ringCount?: number;
  /** Seconds one pulse takes to expand and fade. */
  pulseDuration?: number;
  /** Pulse rings and the AirDrop glyph. */
  ringColor?: string;
  /** Seconds the progress ring takes to wrap an avatar. */
  sendDuration?: number;
  /** Seconds the "Sent" check holds before the radar resets. */
  sentHold?: number;
  sendingColor?: string;
  sentColor?: string;
  photoCount?: number;
  /** The sender's avatar, up to three characters. */
  ownerInitials?: string;
  title?: string;
  hint?: string;
  screenColor?: string;
}

const AirdropRadarContext = createContext<
  | (Pick<
      Required<AirdropRadarProps>,
      | "hint"
      | "ownerInitials"
      | "photoCount"
      | "pulseDuration"
      | "ringColor"
      | "sendDuration"
      | "sendingColor"
      | "sentColor"
      | "title"
    > & {
      people: Person[];
      reduceMotion: boolean | null;
      ringSpread: number;
      rings: number[];
      send: SendState;
      share: (id: string) => void;
    })
  | null
>(null);

const useAirdropRadar = () => {
  const context = use(AirdropRadarContext);

  if (!context) {
    throw new Error("AirdropRadar parts must be used within AirdropRadar.");
  }

  return context;
};

export const AirdropRadar = ({
  children,
  peopleCount = PEOPLE.length,
  ringCount = 3,
  pulseDuration = 3.6,
  ringColor = "#75f8e0",
  sendDuration = 1.9,
  sentHold = 2.2,
  sendingColor = "#0a84ff",
  sentColor = "#30d158",
  photoCount = 3,
  ownerInitials = "KL",
  title = "AirDrop",
  hint = "Tap someone to send",
  screenColor = "#06191e",
  className,
  ...props
}: AirdropRadarProps & Omit<ComponentProps<"div">, keyof AirdropRadarProps>) => {
  const [send, setSend] = useState<SendState>(null);

  const people = useMemo(
    () => PEOPLE.slice(0, Math.max(1, Math.min(PEOPLE.length, Math.round(peopleCount)))),
    [peopleCount],
  );

  const rings = useMemo(
    () => Array.from({ length: Math.max(1, Math.round(ringCount)) }, (_, ring) => ring),
    [ringCount],
  );

  const ringSpread = rings.length > 1 ? 1 / (rings.length - 1) : 0;
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const timers = timersRef.current;

    return () => {
      for (const timer of timers) {
        clearTimeout(timer);
      }
    };
  }, []);

  const share = useCallback(
    (id: string) => {
      setSend({ id, phase: "sending" });
      timersRef.current.push(
        setTimeout(() => {
          setSend({ id, phase: "sent" });
          timersRef.current.push(
            setTimeout(() => {
              setSend(null);
            }, sentHold * 1000),
          );
        }, sendDuration * 1000),
      );
    },
    [sendDuration, sentHold],
  );

  const context = useMemo(
    () => ({
      hint,
      ownerInitials,
      people,
      photoCount,
      pulseDuration,
      reduceMotion,
      ringColor,
      ringSpread,
      rings,
      send,
      sendDuration,
      sendingColor,
      sentColor,
      share,
      title,
    }),
    [
      hint,
      ownerInitials,
      people,
      photoCount,
      pulseDuration,
      reduceMotion,
      ringColor,
      ringSpread,
      rings,
      send,
      sendDuration,
      sendingColor,
      sentColor,
      share,
      title,
    ],
  );

  return (
    <div
      {...props}
      data-slot="airdrop-radar"
      className={cn("relative overflow-hidden w-[520px] h-[540px] text-white", className)}
    >
      <AirdropRadarContext value={context}>
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ backgroundColor: screenColor, color: ringColor }}
        >
          <svg viewBox="-260 -270 520 540" className="size-full">
            <g fill="none" stroke="currentColor" strokeOpacity=".24">
              {[68, 113, 158, 203, 228].map((r) => (
                <circle
                  key={r}
                  r={r}
                  strokeDasharray={r === 228 ? "1 5" : undefined}
                  strokeWidth={r === 228 ? 9 : 0.75}
                />
              ))}
            </g>
          </svg>
        </div>
        {children ?? (
          <>
            <AirdropRadarDial />
            <AirdropRadarHeader />
            <AirdropRadarStatus />
          </>
        )}
      </AirdropRadarContext>
    </div>
  );
};

export const AirdropRadarDial = ({
  className,
  ...props
}: Omit<ComponentProps<"div">, "children">) => {
  const {
    rings,
    pulseDuration,
    ringColor,
    reduceMotion,
    ringSpread,
    people,
    send,
    share,
    sentColor,
    sendingColor,
    sendDuration,
    ownerInitials,
  } = useAirdropRadar();

  return (
    <div
      {...props}
      data-slot="airdrop-radar-dial"
      className={cn("absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2", className)}
    >
      {rings.map((ring) => (
        <motion.span
          key={`${ring}-${rings.length}-${pulseDuration}`}
          aria-hidden
          className="absolute top-1/2 left-1/2 rounded-full border"
          style={{
            borderColor: `color-mix(in srgb, ${ringColor} 40%, transparent)`,
            height: 80,
            width: 80,
            x: "-50%",
            y: "-50%",
          }}
          animate={
            reduceMotion === true
              ? { opacity: 0.4 - ring * ringSpread * 0.2, scale: 2.4 + ring * ringSpread * 4.8 }
              : { opacity: [0.55, 0], scale: [1, 6] }
          }
          transition={
            reduceMotion === true
              ? { duration: 0 }
              : {
                  delay: (ring * pulseDuration) / rings.length,
                  duration: pulseDuration,
                  ease: "easeOut",
                  repeat: Infinity,
                }
          }
        />
      ))}
      {people.map((person, index) => {
        const state = send?.id === person.id ? send.phase : null;
        const dimmed = send !== null && send.id !== person.id;

        return (
          <ButtonPrimitive
            data-slot="airdrop-radar-recipient"
            type="button"
            key={person.id}
            onClick={() => {
              share(person.id);
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: 40 + person.x, top: 40 + person.y }}
            disabled={send !== null}
            render={
              <motion.button
                animate={{ opacity: dimmed ? 0.35 : 1, scale: dimmed ? 0.92 : 1 }}
                transition={{ bounce: 0.3, duration: 0.45, type: "spring" }}
              />
            }
          >
            <motion.span
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                bounce: 0.4,
                delay: 0.3 + index * 0.18,
                duration: 0.5,
                type: "spring",
              }}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="relative grid size-[60px] place-items-center">
                <svg viewBox="0 0 68 68" className="absolute inset-0 size-[60px] -rotate-90">
                  <AnimatePresence>
                    {state && (
                      <motion.circle
                        cx="34"
                        cy="34"
                        r="30"
                        fill="none"
                        stroke={state === "sent" ? sentColor : sendingColor}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeDasharray={RING_CIRCUMFERENCE}
                        initial={{ strokeDashoffset: RING_CIRCUMFERENCE }}
                        animate={{
                          strokeDashoffset: state === "sent" ? 0 : RING_CIRCUMFERENCE * 0.02,
                        }}
                        exit={{ opacity: 0 }}
                        transition={{
                          duration: state === "sent" ? 0.2 : sendDuration,
                          ease: "easeInOut",
                        }}
                      />
                    )}
                  </AnimatePresence>
                </svg>
                <span
                  className={cn(
                    "grid size-[52px] place-items-center rounded-full bg-gradient-to-b text-[15px] font-semibold text-white",
                    person.gradient,
                  )}
                >
                  {state === "sent" ? (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ bounce: 0.55, duration: 0.35, type: "spring" }}
                      className="grid size-full place-items-center rounded-full"
                      style={{ backgroundColor: sentColor }}
                    >
                      <Check className="size-6 text-white" strokeWidth={3} />
                    </motion.span>
                  ) : (
                    <svg
                      viewBox="0 0 52 52"
                      aria-label={person.initials}
                      className="size-full overflow-hidden rounded-full"
                    >
                      <circle cx="26" cy="54" r="21" fill="#faf6cf" />
                      <rect
                        x="12"
                        y="10"
                        width="28"
                        height="32"
                        rx="14"
                        fill={["#ffdbbb", "#9c5943", "#edb697", "#df9662"][index]}
                      />
                      <path
                        fill="#362738"
                        d={
                          [
                            "M10 29Q4 1 29 5Q47 4 41 27L32 14Q26 23 12 20Z",
                            "M11 29Q-1 14 12 10Q24 -4 35 6Q52 14 40 29L35 18Q25 24 15 17Z",
                            "M6 42V22Q5 4 26 4Q48 5 46 42H37V20L25 14L15 23V42Z",
                            "M12 22Q7 3 27 6Q45 7 40 25L36 17H16Z",
                          ][index]
                        }
                      />
                      <circle cx="21" cy="26" r="1.7" />
                      <circle cx="32" cy="26" r="1.7" />
                      <path d="M22 33Q26 37 31 32" fill="none" stroke="#351725" strokeWidth="1.8" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="text-[11px] font-medium text-white/70">
                {state ? PHASE_LABEL[state] : person.name}
              </span>
            </motion.span>
          </ButtonPrimitive>
        );
      })}
      <div className="relative grid size-20 place-items-center rounded-full bg-white/[0.06] ring-1 ring-white/15 backdrop-blur-xl">
        <div
          className="grid size-14 place-items-center rounded-full border border-current font-mono text-[16px] font-semibold"
          style={{ color: ringColor }}
          aria-label="Sender"
        >
          {ownerInitials.slice(0, 3)}
        </div>
      </div>
    </div>
  );
};

export const AirdropRadarHeader = ({ className, children, ...props }: ComponentProps<"div">) => {
  const { ringColor, title } = useAirdropRadar();

  return (
    <div
      {...props}
      data-slot="airdrop-radar-header"
      className={cn(
        "absolute inset-x-0 top-0 flex justify-center items-center gap-2 text-sm font-medium",
        className,
      )}
    >
      {children ?? (
        <>
          <Wifi size={17} style={{ color: ringColor }} />
          {title}
        </>
      )}
    </div>
  );
};

export const AirdropRadarStatus = ({ className, children, ...props }: ComponentProps<"p">) => {
  const { send, photoCount, hint, people } = useAirdropRadar();

  return (
    <p
      {...props}
      data-slot="airdrop-radar-status"
      aria-live="polite"
      className={cn("absolute inset-x-0 bottom-0 text-center text-sm text-white/80", className)}
    >
      {children ?? (send ? statusFor(send.phase, photoCount) : hint || nearbyLabel(people.length))}
    </p>
  );
};
