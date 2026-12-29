"use client";

import { useEffect, useReducer, useRef } from "react";
import type { ComponentProps, ReactNode, Ref } from "react";
import { Button } from "@base-ui/react/button";
import { Check, Copy } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

import { Barcode } from "./barcode";
import { ScratchPanel } from "./scratch-panel";
import type { ScratchPanelProps } from "./scratch-panel";

type CopyStatus = "copied" | "failed" | "idle";

interface CardState {
  copy: CopyStatus;
  revealed: boolean;
}

type CardAction =
  | { status: CopyStatus; type: "copy" }
  | { revealed: boolean; type: "revealedChange" };

const cardReducer = (state: CardState, action: CardAction) =>
  action.type === "copy"
    ? { ...state, copy: action.status }
    : { copy: "idle" as const, revealed: action.revealed };

const COPY_LABELS = { copied: "Copied", failed: "Code selected", idle: "Copy code" } as const;

const COPY_ANNOUNCEMENTS = {
  copied: "Code copied",
  failed: "Copying was blocked, so the code is selected for you to copy",
} as const;

export const ShopMark = ({ className, ...props }: ComponentProps<"svg">) => (
  <svg
    aria-hidden
    className={cn("size-12", className)}
    data-slot="shop-mark"
    fill="currentColor"
    viewBox="0 0 48 48"
    {...props}
  >
    <path d="M23 5v18H5A18 18 0 0 1 23 5Z" />
    <circle cx="34" cy="14" r="9" />
    <path d="M5 25h18v18H5z" />
    <path d="M25 25h18a18 18 0 0 1-18 18Z" />
  </svg>
);

const CodeFace = ({
  accent,
  code,
  codeLabel,
  codeRef,
  copyRef,
  onCopy,
  state,
}: {
  accent: string;
  code: string;
  codeLabel: string;
  codeRef: Ref<HTMLDivElement>;
  copyRef: Ref<HTMLButtonElement>;
  onCopy: () => void;
  state: CardState;
}) => {
  const reduced = useReducedMotion() === true;
  const Icon = state.copy === "copied" ? Check : Copy;

  return (
    <div className="relative flex size-full flex-col items-center justify-center overflow-hidden bg-linear-135 from-[#fdfbfb] to-[#ebedee] px-4 py-6">
      {reduced ? null : (
        <motion.div
          animate={{ x: ["-110%", "190%"] }}
          aria-hidden
          className="pointer-events-none absolute inset-y-0 -left-1/4 w-[70%] -skew-x-[30deg] bg-linear-to-r from-white/0 via-white/80 to-white/0"
          transition={{ duration: 3, ease: "linear", repeat: Infinity }}
        />
      )}
      <div className="relative mb-3 text-[11px] font-semibold tracking-[0.2em] text-gray-500 uppercase">
        {codeLabel}
      </div>
      <motion.div
        animate={state.revealed && !reduced ? { scale: [1, 1.07, 1] } : { scale: 1 }}
        className="relative max-w-full text-center font-mono font-bold tracking-[0.15em] wrap-anywhere text-gray-800 select-text"
        data-slot="scratch-gift-card-code"
        ref={codeRef}
        style={{
          fontSize: `clamp(13px, ${String(84 / (Math.max(1, code.length) * 0.75))}cqw, 26px)`,
        }}
        transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1], times: [0, 0.35, 1] }}
      >
        {code}
      </motion.div>
      <motion.div
        animate={state.revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: reduced ? 0 : 8 }}
        className="relative mt-4"
        initial={false}
        transition={{
          bounce: 0.25,
          delay: state.revealed ? 0.3 : 0,
          type: "spring",
          visualDuration: 0.35,
        }}
      >
        <Button
          className="flex cursor-pointer items-center gap-1.5 rounded-full bg-[color-mix(in_oklab,currentColor_8%,white)] px-4 py-1.5 text-sm font-medium transition-[background-color,scale] duration-150 outline-0 hover:bg-[color-mix(in_oklab,currentColor_16%,white)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current active:scale-[0.96]"
          data-slot="scratch-gift-card-copy"
          onClick={onCopy}
          ref={copyRef}
          style={{ color: accent }}
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              animate={{ opacity: 1, scale: 1 }}
              className="grid"
              exit={{ opacity: 0, scale: 0.5 }}
              initial={{ opacity: 0, scale: 0.5 }}
              key={state.copy === "copied" ? "check" : "copy"}
              transition={{ bounce: 0, type: "spring", visualDuration: 0.18 }}
            >
              <Icon aria-hidden size={14} strokeWidth={2.5} />
            </motion.span>
          </AnimatePresence>
          {COPY_LABELS[state.copy]}
        </Button>
      </motion.div>
    </div>
  );
};

export interface ScratchGiftCardProps extends Pick<
  ScratchPanelProps,
  "actionsRef" | "brushSize" | "coin" | "crumbs" | "foil" | "threshold"
> {
  accent?: string;
  code?: string;
  codeLabel?: string;
  foilLabel?: string;
  legal?: ReactNode;
  mark?: ReactNode;
  onCopied?: (code: string) => void;
  onRevealedChange?: (revealed: boolean) => void;
  serial?: string;
  tagline?: ReactNode;
  title?: ReactNode;
}

export const ScratchGiftCard = ({
  accent = "#2563eb",
  actionsRef,
  brushSize,
  className,
  code = "DEMO-0000-FAKE",
  codeLabel = "Redemption Code",
  coin,
  crumbs,
  foil,
  foilLabel = "Gently scratch to reveal code",
  legal = "Sample card with no cash value. For assistance, ask at any Oddment counter. Non-refundable. Not for resale. Void where prohibited.",
  mark,
  onCopied,
  onRevealedChange,
  serial = "0123 4567 8900 00",
  tagline = "For everything at Oddment.",
  threshold,
  title = "Gift Card",
  ...props
}: ScratchGiftCardProps & Omit<ComponentProps<"div">, keyof ScratchGiftCardProps>) => {
  const [state, dispatch] = useReducer(cardReducer, { copy: "idle", revealed: false });
  const panelRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLButtonElement>(null);
  const wasFocused = useRef(false);

  useEffect(() => {
    if (state.revealed && wasFocused.current) {
      copyRef.current?.focus({ preventScroll: true });
    }
  }, [state.revealed]);

  useEffect(() => {
    if (state.copy === "idle") {
      return () => null;
    }

    const timer = setTimeout(() => {
      dispatch({ status: "idle", type: "copy" });
    }, 2200);

    return () => {
      clearTimeout(timer);
    };
  }, [state.copy]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      dispatch({ status: "copied", type: "copy" });
      onCopied?.(code);
    } catch {
      if (codeRef.current) {
        globalThis.getSelection()?.selectAllChildren(codeRef.current);
      }

      dispatch({ status: "failed", type: "copy" });
    }
  };

  return (
    <div
      className={cn(
        "relative flex min-h-[600px] w-full max-w-[400px] flex-col items-center rounded-[24px] bg-white p-8 text-gray-900 shadow-[0_20px_40px_-10px_rgb(0_0_0/0.1),0_10px_20px_-5px_rgb(0_0_0/0.04)] select-none",
        className,
      )}
      {...props}
      data-revealed={state.revealed ? "" : undefined}
      data-slot="scratch-gift-card"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[24px] bg-linear-to-br from-white/60 via-white/0 to-black/5"
      />
      <div className="relative mt-6 flex w-full flex-col items-center text-center">
        <div className="mb-5">{mark ?? <ShopMark />}</div>
        <div className="mb-2 text-[28px] leading-none font-semibold tracking-tight">{title}</div>
        <div className="text-[15px] font-medium text-gray-500">{tagline}</div>
      </div>
      <ScratchPanel
        actionsRef={actionsRef}
        brushSize={brushSize}
        className="z-10 mt-10"
        coin={coin}
        crumbs={crumbs}
        foil={foil}
        label={foilLabel}
        onRevealedChange={(revealed) => {
          wasFocused.current = panelRef.current?.contains(document.activeElement) ?? false;
          dispatch({ revealed, type: "revealedChange" });
          onRevealedChange?.(revealed);
        }}
        ref={panelRef}
        threshold={threshold}
      >
        <CodeFace
          accent={accent}
          code={code}
          codeLabel={codeLabel}
          codeRef={codeRef}
          copyRef={copyRef}
          onCopy={() => {
            void copyCode();
          }}
          state={state}
        />
      </ScratchPanel>
      <div className="relative mt-auto flex w-full flex-col items-center pt-8">
        <Barcode className="mb-6 w-4/5 opacity-60" value={serial} />
        <div className="max-w-[90%] text-center text-[11px] leading-[1.4] text-pretty text-gray-500">
          {legal}
        </div>
      </div>
      <output className="sr-only">
        {state.revealed ? `${codeLabel} revealed` : ""}
        {state.copy === "idle" ? "" : `. ${COPY_ANNOUNCEMENTS[state.copy]}`}
      </output>
    </div>
  );
};
