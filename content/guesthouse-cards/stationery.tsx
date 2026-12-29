"use client";

import { createContext, use, useId } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Toggle } from "@base-ui/react/toggle";
import { ArrowRight, Croissant, KeyRound, LockOpen, MapPin, Scissors, Wifi } from "lucide-react";
import { cn } from "cn";

const PAPER_GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg width='200' height='200' viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.5' numOctaves='3' stitchTiles='stitch'/></filter><rect width='200' height='200' fill='white'/><rect width='200' height='200' filter='url(#n)' opacity='0.32'/></svg>",
)}")`;

const SERIF = "font-['Noto_Serif',ui-serif,Georgia,serif]";
const TYPEWRITER = "font-['Courier_Prime','Courier_New',monospace]";

export const GrainContext = createContext(0.4);

const fitType = (text: string, size: number, floor: number, characters: number) =>
  Math.max(floor, Math.min(size, (size * characters) / Math.max(text.length, 1)));

type NativeProps<Own> = Own & Omit<ComponentProps<"article">, keyof Own>;

interface StationeryCardProps {
  /** Paper colour. */
  color: string;
}

export const StationeryCard = ({
  color,
  className,
  style,
  children,
  ...props
}: NativeProps<StationeryCardProps>) => {
  const grain = use(GrainContext);

  return (
    <article
      data-slot="stationery-card"
      className={cn(
        "relative isolate overflow-hidden rounded-lg text-[#1f1f1f] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.05),inset_0_1px_0_rgb(255_255_255/0.25)]",
        SERIF,
        className,
      )}
      {...props}
      style={{ backgroundColor: color, ...style }}
    >
      <div
        className="absolute inset-0 -z-10 mix-blend-multiply"
        style={{ backgroundImage: PAPER_GRAIN, opacity: grain }}
      />
      {children}
    </article>
  );
};

interface MarginNoteProps {
  className?: string;
  children: ReactNode;
}

const MarginNote = ({ className, children }: MarginNoteProps) => (
  <div className={cn("absolute inset-y-0 grid place-content-center", className)}>
    <p
      className={cn(
        "text-[10px] leading-4 tracking-[0.16em] whitespace-nowrap uppercase [writing-mode:vertical-rl]",
        TYPEWRITER,
      )}
    >
      {children}
    </p>
  </div>
);

const Finch = () => (
  <svg viewBox="0 0 200 200" className="size-24" aria-hidden>
    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3">
      <path d="M40,120 Q60,110 80,115 T120,110 T160,115" />
      <path d="M50,120 L60,150 M140,115 L150,145 M100,112 L110,148" />
      <path d="M30,130 L10,130 M25,125 L15,125" strokeWidth="2" />
    </g>
    <g fill="currentColor">
      <path d="M140,80 Q130,60 110,65 Q90,50 70,70 L60,90 Q80,100 100,95 L120,90 Z" />
      <circle cx="110" cy="55" r="10" />
      <path d="M120,55 L140,50 L135,70 Z" />
    </g>
  </svg>
);

const RoomStamp = ({ room }: { room: string }) => (
  <div className="relative flex h-32 w-36 -rotate-6 flex-col items-center justify-end pb-5">
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="absolute inset-0 size-full"
      fill="none"
      stroke="currentColor"
      aria-hidden
    >
      <path
        d="M50 4 Q62 27 72 47 T96 91 Q72 93 50 91 T4 91 Q17 66 27 48 T50 4 Z"
        strokeDasharray="2.4 1.1"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M50 12 Q59 30 69 50 T90 87 Q70 86 50 87.5 T10 87 Q21 66 30 49 T50 12 Z"
        strokeWidth="0.8"
      />
    </svg>
    <span className="text-[10px] leading-none font-medium tracking-[0.14em] uppercase [font-family:'DM_Sans',ui-sans-serif,sans-serif]">
      Room
    </span>
    <span
      className={cn("flex h-[30px] max-w-[72px] items-center leading-none font-bold", TYPEWRITER)}
      style={{ fontSize: fitType(room, 30, 12, 4) }}
    >
      <span className="truncate">{room}</span>
    </span>
  </div>
);

const GREETING = ["For cosy", "days"] as const;
const HOUSE = ["Haus", "Fink"] as const;

interface WelcomeCardProps {
  color?: string;
  /** Greeting set in two lines, the second in italics. */
  greeting?: readonly [string, string];
  /** House name set in two lines, the second in italics. */
  house?: readonly [string, string];
  room?: string;
  /** Colour of the lining seen through the thumb notch. */
  lining?: string;
  defaultUnlocked?: boolean;
  onUnlockedChange?: (unlocked: boolean) => void;
}

export const WelcomeCard = ({
  color = "#ffc233",
  greeting = GREETING,
  house = HOUSE,
  room = "204",
  lining = "#f4f1ea",
  defaultUnlocked = false,
  onUnlockedChange,
  className,
  ...props
}: NativeProps<WelcomeCardProps>) => (
  <StationeryCard
    data-slot="welcome-card"
    color={color}
    className={cn("h-[540px] w-[420px]", className)}
    {...props}
  >
    <div
      className="absolute top-0 left-1/2 h-16 w-32 -translate-x-1/2 rounded-b-full shadow-[inset_0_2px_4px_rgb(0_0_0/0.18),inset_0_10px_18px_-8px_rgb(0_0_0/0.16),0_1px_0_rgb(255_255_255/0.35)]"
      style={{ backgroundColor: lining }}
    />
    <h3
      className="absolute inset-x-10 top-[72px] leading-none tracking-[-0.045em] [overflow-wrap:anywhere]"
      style={{ fontSize: fitType(greeting[0], 60, 30, 14) }}
    >
      {greeting[0]}
      <em className="block pl-4">{greeting[1]}</em>
    </h3>
    <div className="absolute inset-x-0 top-[238px] flex flex-col items-center">
      <Finch />
      <p className="mt-3 text-center text-[36px] leading-[40px]">
        <span className="block text-[30px] leading-9">at</span>
        {house[0]}
        <em className="block">{house[1]}</em>
      </p>
    </div>
    <div className="absolute bottom-9 left-8">
      <RoomStamp room={room} />
    </div>
    <div className="absolute right-10 bottom-10">
      <Toggle
        defaultPressed={defaultUnlocked}
        onPressedChange={onUnlockedChange}
        aria-label={`Unlock room ${room}`}
        className={cn(
          "group pointer-events-auto relative grid size-16 cursor-pointer place-items-center rounded-full bg-[#1f1f1f] text-[#ffc233] shadow-[0_10px_15px_-3px_rgb(0_0_0/0.2)] outline-offset-3 outline-[#1f1f1f]",
          "transition-[scale,background-color,color] duration-200 ease-out focus-visible:outline-2 active:scale-95 data-pressed:bg-[#f4f1ea] data-pressed:text-[#1f1f1f] pointer-fine:hover:scale-108 pointer-fine:active:scale-95 motion-reduce:transition-none",
        )}
      >
        <KeyRound
          className="col-start-1 row-start-1 size-6 transition-[scale,rotate,opacity] duration-300 ease-out group-data-pressed:scale-50 group-data-pressed:rotate-90 group-data-pressed:opacity-0 motion-reduce:transition-none"
          strokeWidth={1.75}
        />
        <LockOpen
          className="col-start-1 row-start-1 size-6 scale-50 -rotate-90 opacity-0 transition-[scale,rotate,opacity] duration-300 ease-out group-data-pressed:scale-100 group-data-pressed:rotate-0 group-data-pressed:opacity-100 motion-reduce:transition-none"
          strokeWidth={1.75}
        />
      </Toggle>
    </div>
  </StationeryCard>
);

interface ExploreCardProps {
  color?: string;
  heading?: string;
  body?: string;
  /** Text that travels around the ring. */
  ring?: string;
  margin?: string;
}

export const ExploreCard = ({
  color = "#c65d3b",
  heading = "Explore the area",
  body = "Discover the hidden trails of the Linden Valley.",
  ring = "Oberlinden • Have a wonderful stay • ",
  margin = "tel. 0555 6260 • mail stay@hausfink.example",
  className,
  ...props
}: NativeProps<ExploreCardProps>) => {
  const ringId = useId();

  return (
    <StationeryCard
      data-slot="explore-card"
      color={color}
      className={cn("h-[550px] w-[380px] text-[#f4f1ea]", className)}
      {...props}
    >
      <svg
        viewBox="0 0 200 200"
        className="absolute top-20 -left-12 size-60 animate-[spin_60s_linear_infinite] overflow-visible motion-reduce:animate-none"
        aria-hidden
      >
        <path id={ringId} d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0" fill="none" />
        <circle cx="100" cy="100" r="99" fill="none" stroke="currentColor" strokeOpacity="0.35" />
        <circle
          cx="100"
          cy="100"
          r="70"
          fill="none"
          stroke="currentColor"
          strokeDasharray="1 5"
          strokeLinecap="round"
          strokeOpacity="0.6"
        />
        <text className={cn("fill-current text-[12px] uppercase", TYPEWRITER)}>
          <textPath href={`#${ringId}`} textLength="498">
            {ring}
          </textPath>
        </text>
      </svg>
      <div className="absolute inset-x-12 bottom-20 text-center">
        <MapPin className="mx-auto mb-5 size-14" strokeWidth={1.25} aria-hidden />
        <h3 className="text-[32px] leading-tight italic">{heading}</h3>
        <p className={cn("mx-auto mt-3 max-w-[210px] text-[13px] leading-relaxed", TYPEWRITER)}>
          {body}
        </p>
      </div>
      <MarginNote className="right-4 opacity-75">{margin}</MarginNote>
    </StationeryCard>
  );
};

export interface RegistrationEntry {
  label: string;
  value: string;
}

const STAY: readonly RegistrationEntry[] = [
  { label: "Guest name", value: "Elena V. Marten" },
  { label: "Check in", value: "Oct 24, 2026" },
  { label: "Check out", value: "Oct 28, 2026" },
];

const POSTMARK = ["Official", "receipt", "No. 992"] as const;

interface RegistrationCardProps {
  color?: string;
  entries?: readonly RegistrationEntry[];
  /** Three short lines inside the postmark. */
  postmark?: readonly [string, string, string];
  margin?: string;
}

export const RegistrationCard = ({
  color = "#d1d1c9",
  entries = STAY,
  postmark = POSTMARK,
  margin = "hausfink.example s. 1421",
  className,
  ...props
}: NativeProps<RegistrationCardProps>) => (
  <StationeryCard
    data-slot="registration-card"
    color={color}
    className={cn("h-[580px] w-[400px]", className)}
    {...props}
  >
    <div className="absolute inset-y-0 left-10 border-l border-black/10" />
    <MarginNote className="left-3 opacity-70">{margin}</MarginNote>
    <div
      className={cn(
        "absolute top-12 right-8 grid size-24 -rotate-12 place-items-center rounded-full border border-black/25 p-2 text-center text-[11px] leading-[1.25] text-black/75 uppercase",
        TYPEWRITER,
      )}
    >
      <p className="grid size-full place-content-center rounded-full border border-dashed border-black/35">
        {postmark.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </p>
    </div>
    <dl className="absolute right-8 bottom-10 left-12">
      {entries.map((entry) => (
        <div
          key={entry.label}
          className="border-b border-black/10 py-4 pl-2 last:border-transparent"
        >
          <dt className={cn("text-xs tracking-widest text-black/60 uppercase", TYPEWRITER)}>
            {entry.label}
          </dt>
          <dd className="mt-1 truncate text-[21px] leading-7 tracking-[-0.02em]">{entry.value}</dd>
        </div>
      ))}
    </dl>
    <div
      className={cn(
        "absolute inset-x-0 bottom-0 flex h-9 items-center justify-between border-t-2 border-dashed border-black/15 px-6 text-[10px] tracking-wider uppercase",
        TYPEWRITER,
      )}
    >
      <span className="pl-5">Tear here for receipt</span>
      <Scissors className="size-4 opacity-60" strokeWidth={1.5} aria-hidden />
    </div>
  </StationeryCard>
);

export interface HouseNote {
  title: string;
  body: readonly string[];
  icon: ReactNode;
  /** Seal colour behind the icon. */
  seal: string;
}

const NOTES: readonly HouseNote[] = [
  {
    body: ["Front desk open 24/7.", "Dial 9 for assistance."],
    icon: <ArrowRight className="size-4" />,
    seal: "#1f1f1f",
    title: "Check-in",
  },
  {
    body: ["Network: FinkGuest", "Pass: CosyStay204"],
    icon: <Wifi className="size-4" />,
    seal: "#c65d3b",
    title: "Wifi access",
  },
  {
    body: ["Served daily", "07:00 – 11:00"],
    icon: <Croissant className="size-4 text-[#1f1f1f]" />,
    seal: "#ffc233",
    title: "Breakfast",
  },
];

const NOTES_HEADING = ["House", "notes"] as const;

interface HouseNotesCardProps {
  color?: string;
  heading?: readonly [string, string];
  notes?: readonly HouseNote[];
}

export const HouseNotesCard = ({
  color = "#fbf8f1",
  heading = NOTES_HEADING,
  notes = NOTES,
  className,
  ...props
}: NativeProps<HouseNotesCardProps>) => (
  <StationeryCard
    data-slot="house-notes-card"
    color={color}
    className={cn("h-[550px] w-[390px] px-9 pt-10", className)}
    {...props}
  >
    <h3 className="text-[46px] leading-none tracking-[-0.045em]">
      {heading[0]} <em>{heading[1]}</em>
    </h3>
    <ul className="mt-9">
      {notes.map((note) => (
        <li key={note.title} className="flex gap-4 border-t border-black/12 py-6 last:border-b">
          <span
            className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-white"
            style={{ backgroundColor: note.seal }}
            aria-hidden
          >
            {note.icon}
          </span>
          <div>
            <h4 className="text-[21px] leading-8 tracking-[-0.02em]">{note.title}</h4>
            {note.body.map((line) => (
              <p key={line} className={cn("text-[13px] leading-[1.6] text-black/75", TYPEWRITER)}>
                {line}
              </p>
            ))}
          </div>
        </li>
      ))}
    </ul>
  </StationeryCard>
);
