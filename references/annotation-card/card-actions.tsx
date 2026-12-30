import { Button } from "@base-ui/react/button";
import { Input } from "@base-ui/react/input";
import { Menu } from "@base-ui/react/menu";
import { ArrowUp, Check, Ellipsis, RotateCcw } from "lucide-react";
import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import type { RefObject } from "react";
import { cn } from "cn";

import { KINDS, SEVERITY } from "./severity";
import type { AnnotationKind } from "./severity";
import type { useHold } from "./use-hold";

const FOCUS = "outline-0 outline-offset-2 outline-[#3b82f6] focus-visible:outline-2";

interface KindMenuProps {
  container: RefObject<HTMLElement | null>;
  disabled: boolean;
  fontSize: string;
  kind: AnnotationKind;
  onKindChange: (kind: AnnotationKind) => void;
}

export const KindMenu = ({ container, disabled, fontSize, kind, onKindChange }: KindMenuProps) => (
  <Menu.Root modal={false}>
    <Menu.Trigger
      aria-label="Change severity"
      disabled={disabled}
      className={cn(
        "relative flex size-[1.5em] items-center justify-center rounded-[0.25em] text-[#6b6280] transition-[color,background-color,opacity] duration-200 before:absolute before:-inset-[0.5em] hover:bg-white/10 hover:text-white data-disabled:opacity-0 data-popup-open:bg-white/10 data-popup-open:text-white",
        FOCUS,
      )}
    >
      <Ellipsis className="size-[1.25em] fill-current" strokeWidth={2.5} />
    </Menu.Trigger>
    <Menu.Portal container={container}>
      <Menu.Positioner align="end" side="bottom" sideOffset={6} className="z-20 outline-0">
        <Menu.Popup
          style={{ fontSize }}
          className="w-[10em] origin-(--transform-origin) rounded-[0.75em] border border-[#2c2147] bg-[#150d2b] p-[0.3em] shadow-[0_12px_32px_rgba(0,0,0,0.5)] outline-0 transition-[transform,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
        >
          <Menu.RadioGroup
            value={kind}
            onValueChange={(value: AnnotationKind) => {
              onKindChange(value);
            }}
          >
            {KINDS.map((option) => (
              <Menu.RadioItem
                key={option}
                value={option}
                closeOnClick
                className="flex cursor-pointer items-center gap-[0.65em] rounded-[0.5em] px-[0.6em] py-[0.5em] text-[0.875em] text-[#c9c2d8] outline-0 select-none data-highlighted:bg-white/8 data-highlighted:text-white"
              >
                <span
                  aria-hidden
                  className="size-[0.75em] rounded-full"
                  style={{ background: SEVERITY[option].light }}
                />
                {SEVERITY[option].label}
                <Menu.RadioItemIndicator className="ms-auto">
                  <Check aria-hidden className="size-[1em]" />
                </Menu.RadioItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
);

interface ReplyFieldProps {
  draft: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onDraftChange: (draft: string) => void;
  onFocus: () => void;
  onSend: () => void;
}

export const ReplyField = ({
  draft,
  inputRef,
  onDraftChange,
  onFocus,
  onSend,
}: ReplyFieldProps) => {
  const isEmpty = draft.trim() === "";

  return (
    <form
      className="relative h-[2.234em] min-w-0 flex-1"
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <Input
        ref={inputRef}
        aria-label="Reply"
        autoComplete="off"
        className={cn(
          "h-full w-full rounded-[0.65em] bg-white/5 ps-[0.85em] pe-[2.6em] text-[0.8125em] text-white transition-colors duration-200 placeholder:text-[#8d84a3] hover:bg-white/8 focus:bg-white/8 pointer-coarse:text-[max(16px,0.8125em)]",
          FOCUS,
        )}
        placeholder="Reply"
        value={draft}
        onFocus={onFocus}
        onValueChange={onDraftChange}
      />
      <Button
        aria-label="Send reply"
        className={cn(
          "absolute inset-y-0 end-[0.3em] my-auto flex size-[1.6em] items-center justify-center rounded-[0.4em] bg-white text-[#0e081f] transition-[transform,opacity] duration-200 ease-out active:scale-95",
          FOCUS,
          isEmpty && "pointer-events-none scale-75 opacity-0",
        )}
        disabled={isEmpty}
        type="submit"
      >
        <ArrowUp aria-hidden className="size-[1em]" strokeWidth={2.5} />
      </Button>
    </form>
  );
};

const Ring = ({ progress }: { progress: MotionValue<number> }) => {
  const length = useTransform(progress, (value) => Math.max(0.001, value));
  const opacity = useTransform(progress, [0, 0.02], [0, 1]);

  return (
    <svg aria-hidden className="size-[1.25em] -rotate-90" fill="none" viewBox="0 0 20 20">
      <circle cx="10" cy="10" opacity="0.25" r="8" stroke="currentColor" strokeWidth="2" />
      <motion.circle
        cx="10"
        cy="10"
        r="8"
        stroke={SEVERITY.resolved.tint}
        strokeLinecap="round"
        strokeWidth="2.5"
        style={{ opacity, pathLength: length }}
      />
      <path
        className="origin-center rotate-90"
        d="m6.8 10.2 2.2 2.2 4.2-4.6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.75"
      />
    </svg>
  );
};

const LABELS = ["Hold to resolve", "Keep holding"] as const;

interface ResolveButtonProps {
  hold: ReturnType<typeof useHold>;
  resolved: boolean;
  onReopen: () => void;
}

const ACTION_BUTTON =
  "flex h-[2.75em] shrink-0 cursor-pointer items-center justify-center gap-[0.5em] rounded-[0.65em] bg-white/5 px-[0.85em] text-[0.8125em] font-medium text-white transition-[background-color,transform] duration-200 ease-out select-none hover:bg-white/10";

export const ResolveButton = ({ hold, resolved, onReopen }: ResolveButtonProps) =>
  resolved ? (
    <Button key="reopen" className={cn(ACTION_BUTTON, "active:scale-97", FOCUS)} onClick={onReopen}>
      <RotateCcw aria-hidden className="size-[1.1em]" />
      Reopen
    </Button>
  ) : (
    <Button
      key="resolve"
      className={cn(
        ACTION_BUTTON,
        "touch-none [-webkit-touch-callout:none]",
        FOCUS,
        hold.holding && "scale-97 bg-white/12",
      )}
      data-holding={hold.holding ? "" : undefined}
      {...hold.holdProps}
    >
      <Ring progress={hold.progress} />
      <span className="grid text-start">
        {LABELS.map((label, index) => {
          const isShown = (index === 1) === hold.holding;

          return (
            <span
              key={label}
              aria-hidden={isShown ? undefined : true}
              className={cn(
                "col-start-1 row-start-1 transition-opacity duration-150",
                isShown ? "opacity-100" : "opacity-0",
              )}
            >
              {label}
            </span>
          );
        })}
      </span>
    </Button>
  );
