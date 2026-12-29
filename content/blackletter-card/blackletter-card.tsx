"use client";

import { useId, useMemo } from "react";
import type { ComponentProps, CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { Button } from "@base-ui/react/button";
import { motion, useReducedMotion, useSpring } from "motion/react";
import { ArrowDownIcon, ArrowUpRightIcon, PlusIcon } from "lucide-react";
import { cn } from "cn";

import { Gatefold } from "./gatefold";
import { useMeasuredName } from "./name-plate";
import { compose, stack } from "./nib";
import { useGate } from "./use-gate";
import type { GateOptions, Notice, ProtocolField } from "./use-gate";

const FONT_SHEET =
  "https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=UnifrakturMaguntia&display=swap";

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.08'/%3E%3C/svg%3E\")";

const LEAN = { damping: 24, stiffness: 160 };
const PROOF = ["#00aeef", "#ec008c", "#fff200", "#000000", "#00aeef", "#ec008c"];
const HOLD_NAME = 2.2;
const HOLD_OPEN = 3.6;

const META =
  "text-[length:calc(var(--spacing)*2.3)] leading-[1.4] tracking-[0.06em] uppercase opacity-80";

const ACTION =
  "flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 border border-(--blackletter-ink) px-3 py-2.75 text-[length:calc(var(--spacing)*2.9)] leading-[1.3] uppercase outline-0 transition-[color,background-color,scale] duration-200 hover:bg-(--blackletter-ink) hover:text-(--blackletter-paper) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--blackletter-ink) active:scale-[0.98]";

const DEFAULT_FIELDS: readonly ProtocolField[] = [
  { kind: "email", label: "Comm_Link", value: "oriel@guild.example" },
  { kind: "tel", label: "Voice_Line", value: "+1 202 555 0142" },
  { kind: "url", label: "Archive", value: "https://guild.example/ashlar" },
  { kind: "note", label: "Public_Key", value: "884-29-X/7F1C-A0E2" },
];

const VCARD = { email: "EMAIL", note: "NOTE", tel: "TEL", url: "URL" } as const;

const save = (name: string, fields: readonly ProtocolField[]) => {
  const [last = "", ...rest] = name.split(/\s+/u).toReversed();

  const card = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${last};${rest.toReversed().join(" ")};;;`,
    `FN:${name}`,
    ...fields.map(({ kind = "note", value }) => `${VCARD[kind]}:${value}`),
    "END:VCARD",
  ].join("\r\n");

  const url = URL.createObjectURL(new Blob([card], { type: "text/vcard" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.toLowerCase().replaceAll(/\s+/gu, "-") || "contact"}.vcf`;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
};

const CornerMarks = () => (
  <span aria-hidden className="pointer-events-none absolute inset-2">
    <span className="absolute top-0 left-0 size-2 border-t border-l border-(--blackletter-ink)" />
    <span className="absolute top-0 right-0 size-2 border-t border-r border-(--blackletter-ink)" />
    <span className="absolute bottom-0 left-0 size-2 border-b border-l border-(--blackletter-ink)" />
    <span className="absolute right-0 bottom-0 size-2 border-r border-b border-(--blackletter-ink)" />
  </span>
);

const PressMarks = () => (
  <span aria-hidden className="pointer-events-none absolute inset-0">
    <span className="absolute top-10 -right-6.25 flex flex-col border border-(--blackletter-paper)">
      {PROOF.map((color, index) => (
        <span key={`${index}-${color}`} className="size-2" style={{ background: color }} />
      ))}
    </span>
    {["-top-6", "-bottom-6"].map((place) => (
      <svg
        key={place}
        viewBox="0 0 16 16"
        className={cn("absolute left-1/2 size-4 -translate-x-1/2 opacity-35", place)}
        fill="none"
        stroke="var(--blackletter-paper)"
      >
        <circle cx="8" cy="8" r="5" />
        <path d="M0 8H16M8 0V16" />
      </svg>
    ))}
  </span>
);

export interface BlackletterCardProps extends GateOptions {
  /** Set one word to a line, on up to three lines. */
  name?: string;
  role?: string;
  /** Lines at the top left of the card. */
  file?: readonly string[];
  /** Lines at the top center of the card. */
  stamp?: readonly string[];
  serial?: string;
  fields?: readonly ProtocolField[];
  /** Set the name in capitals. */
  capitals?: boolean;
  /** Width of the pen, in card units of 1/400 of the card's width. */
  nib?: number;
  /** Angle the pen is held at, in degrees. */
  nibAngle?: number;
  /** Seconds per letter. */
  pace?: number;
  /** How far the doors turn, in degrees. */
  swing?: number;
  /** Overshoot of the doors, from 0 to 1. */
  bounce?: number;
  /** Lean toward the pointer, in degrees. */
  tilt?: number;
  /** Strength of the ruled lines, from 0 to 1. */
  ruling?: number;
  /** Height of the card in pixels; it shrinks on its own to fit the screen. */
  size?: number;
  paper?: string;
  ink?: string;
}

interface CardStyle extends CSSProperties {
  "--blackletter-ink": string;
  "--blackletter-paper": string;
  "--spacing": string;
}

const themeOf = ({
  ink = "#080808",
  paper = "#e6dcca",
  size = 620,
}: Pick<BlackletterCardProps, "ink" | "paper" | "size">) => {
  const theme: CardStyle = {
    "--blackletter-ink": ink,
    "--blackletter-paper": paper,
    "--spacing": `min(${size / 160}px, calc((100vw - 56px) / 100), calc((100dvh - 88px) / 160))`,
  };

  return theme;
};

const Texture = ({ ruling = 0.5 }: { ruling: number | undefined }) => (
  <>
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{ backgroundImage: GRAIN }}
    />
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0_2px,rgb(0_0_0/0.16)_2px_4px)]"
      style={{ opacity: ruling }}
    />
  </>
);

const DEFAULT_FILE = ["File: Archive_04", "Loc: Sector_7", "Class: Master_Mason"];
const DEFAULT_STAMP = ["Date: 2084.11.02", "Res: 400dpi"];

const Masthead = ({
  file = DEFAULT_FILE,
  stamp = DEFAULT_STAMP,
}: Pick<BlackletterCardProps, "file" | "stamp">) => (
  <header className="relative flex h-14.75 shrink-0 items-start justify-between border-b border-(--blackletter-ink) px-4 py-3">
    <div className={META}>
      {file.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
    <div className={cn(META, "text-right")}>
      {stamp.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
    <span
      aria-hidden
      className="h-6 w-15 bg-[repeating-linear-gradient(90deg,var(--blackletter-ink)_0_1px,transparent_1px_3px)]"
    />
  </header>
);

const useLean = (tilt = 4) => {
  const reduced = useReducedMotion() === true;
  const rotateX = useSpring(0, LEAN);
  const rotateY = useSpring(0, LEAN);

  const follow = ({ clientX, clientY, currentTarget, pointerType }: PointerEvent<HTMLElement>) => {
    if (!reduced && pointerType === "mouse") {
      const box = currentTarget.getBoundingClientRect();
      rotateX.set((0.5 - (clientY - box.top) / box.height) * tilt);
      rotateY.set(((clientX - box.left) / box.width - 0.5) * tilt);
    }
  };

  const handleLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  return { follow, handleLeave, style: { rotateX, rotateY } };
};

const statusOf = (notice: Notice | null, isOpen: boolean) => {
  if (notice) {
    return `${notice.isCopied ? "Copied" : "Selected"}: ${notice.label}`;
  }

  return isOpen ? "Gate_Open" : "Verified";
};

interface ColophonProps {
  name: string;
  serial: string | undefined;
  fields: readonly ProtocolField[];
  panelId: string;
  status: string;
  isQuiet: boolean;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

const Colophon = ({
  name,
  serial = "884-29-X",
  fields,
  panelId,
  status,
  isQuiet,
  isOpen,
  onOpenChange,
}: ColophonProps) => {
  const mail = fields.find(({ kind }) => kind === "email");

  return (
    <footer className="relative flex shrink-0 flex-col gap-3 border-t border-(--blackletter-ink) p-5">
      <p className={META}>Protocol [{isOpen ? "Open" : "Connect"}]:</p>
      <div className="flex gap-3">
        {mail ? (
          <Button
            nativeButton={false}
            render={<a href={`mailto:${mail.value}`} aria-label={`Email ${name}`} />}
            className={ACTION}
          >
            <span className="truncate">Comm_Link</span>
            <ArrowUpRightIcon className="size-3.5 shrink-0" strokeWidth={1.5} />
          </Button>
        ) : null}
        <Button
          aria-label="Download contact card"
          onClick={() => {
            save(name, fields);
          }}
          className={ACTION}
        >
          <span className="truncate">Download_Key</span>
          <ArrowDownIcon className="size-3.5 shrink-0" strokeWidth={1.5} />
        </Button>
      </div>
      <Button
        data-slot="blackletter-card-handshake"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => {
          onOpenChange(!isOpen);
        }}
        className={ACTION}
      >
        <span className="truncate">{isOpen ? "Seal_Gate" : "Initialize_Handshake"}</span>
        <PlusIcon
          className={cn(
            "size-3.5 shrink-0 transition-transform duration-300",
            isOpen && "rotate-135",
          )}
          strokeWidth={1.5}
        />
      </Button>
      <div className={cn(META, "mt-1 flex justify-between gap-4")}>
        <p className="truncate">ID: {serial}</p>
        <output aria-live={isQuiet ? "off" : "polite"} className="shrink-0">
          {status}
        </output>
      </div>
    </footer>
  );
};

export const BlackletterCard = ({
  name = "Oriel Ashlar",
  role = "Sys_Architect // Guild_Leader",
  file,
  stamp,
  serial,
  fields = DEFAULT_FIELDS,
  capitals = true,
  nib = 15,
  nibAngle = 38,
  pace = 0.24,
  swing,
  bounce,
  tilt,
  ruling,
  size,
  paper,
  ink,
  defaultOpen,
  onOpenChange,
  onCopy,
  autoPlay,
  className,
  style,
  ...props
}: BlackletterCardProps & Omit<ComponentProps<"section">, keyof BlackletterCardProps>) => {
  const panelId = useId();
  const lean = useLean(tilt);

  const written = capitals ? name.toUpperCase() : name;

  const { isReady, lines, ruler } = useMeasuredName(stack(written));

  const script = useMemo(
    () => compose(lines, { angle: nibAngle, width: nib }),
    [lines, nib, nibAngle],
  );

  const writeTime = script.letters * pace;

  const { copy, hold, isOpen, isTouring, notice, setOpen } = useGate(
    { autoPlay, defaultOpen, onCopy, onOpenChange },
    { closedFor: writeTime + HOLD_NAME, openFor: HOLD_OPEN },
  );

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    hold();
    lean.follow(event);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    hold();

    if (event.key === "Escape" && isOpen) {
      setOpen(false);
    }
  };

  return (
    <section
      aria-label={name}
      data-slot="blackletter-card"
      data-open={isOpen ? "" : undefined}
      className={cn(
        "relative h-160 w-100 shrink-0 [font-family:'Share_Tech_Mono',ui-monospace,monospace] text-(--blackletter-ink) antialiased perspective-[1000px]",
        className,
      )}
      {...props}
      style={{ ...style, ...themeOf({ ink, paper, size }) }}
    >
      <link rel="stylesheet" href={FONT_SHEET} precedence="default" />
      {ruler}
      <motion.div
        className="absolute inset-0 bg-(--blackletter-paper) shadow-[0_0_50px_rgb(0_0_0/0.8)]"
        style={lean.style}
        onPointerMove={handlePointerMove}
        onPointerLeave={lean.handleLeave}
        onPointerDown={hold}
        onKeyDown={handleKeyDown}
      >
        <Texture ruling={ruling} />
        <CornerMarks />
        <PressMarks />
        <div className="absolute inset-3.75 flex flex-col border border-(--blackletter-ink)">
          <Masthead file={file} stamp={stamp} />
          <div className="relative flex flex-1 flex-col items-center justify-center gap-4 px-4">
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(var(--blackletter-ink)_1px,transparent_1px),linear-gradient(90deg,var(--blackletter-ink)_1px,transparent_1px)] bg-size-[calc(var(--spacing)*5)_calc(var(--spacing)*5)] opacity-5"
            />
            <h2 className="sr-only">{name}</h2>
            <Gatefold
              id={panelId}
              name={name}
              script={script}
              isReady={isReady}
              fields={fields}
              isOpen={isOpen}
              onOpenChange={setOpen}
              onCopy={(field) => {
                void copy(field);
              }}
              copied={notice?.isCopied === true ? notice.label : null}
              failed={notice?.isCopied === false ? notice.label : null}
              angle={nibAngle}
              writeTime={writeTime}
              swing={swing}
              bounce={bounce}
            />
            {role === "" ? null : (
              <p className="relative max-w-full truncate border border-(--blackletter-ink) bg-(--blackletter-paper) px-3 py-1 text-[length:calc(var(--spacing)*2.6)] leading-[1.3] tracking-[0.18em] uppercase shadow-[4px_4px_0_rgb(8_8_8/0.15)]">
                {role}
              </p>
            )}
          </div>
          <Colophon
            name={name}
            serial={serial}
            fields={fields}
            panelId={panelId}
            status={statusOf(notice, isOpen)}
            isQuiet={isTouring}
            isOpen={isOpen}
            onOpenChange={setOpen}
          />
        </div>
      </motion.div>
    </section>
  );
};
