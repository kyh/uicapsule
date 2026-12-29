"use client";

import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import { useReducedMotion } from "motion/react";

const RESUME_DELAY = 9000;
const COPIED_FOR = 1600;
const SELECTED_FOR = 5000;

export interface ProtocolField {
  label: string;
  value: string;
  /** What the value is, for the mail link and the downloaded contact. */
  kind?: "email" | "note" | "tel" | "url";
}

export interface GateOptions {
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  /** Called once a value is on the clipboard. */
  onCopy?: (field: ProtocolField) => void;
  /** Open and close by itself until someone touches the card. */
  autoPlay?: boolean;
}

export interface Notice {
  label: string;
  isCopied: boolean;
}

interface GateState {
  isHeld: boolean;
  isOpen: boolean;
  notice: Notice | null;
}

const merge = (state: GateState, patch: Partial<GateState>) => ({ ...state, ...patch });

const write = async (value: string) => {
  try {
    await navigator.clipboard.writeText(value);

    return true;
  } catch {
    return false;
  }
};

export const useGate = (
  { defaultOpen = false, onOpenChange, onCopy, autoPlay = false }: GateOptions,
  { closedFor, openFor }: { closedFor: number; openFor: number },
) => {
  const reduced = useReducedMotion() === true;

  const [state, update] = useReducer(merge, {
    isHeld: false,
    isOpen: defaultOpen,
    notice: null,
  });

  const resume = useRef<ReturnType<typeof setTimeout>>(undefined);
  const clear = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isTouring = autoPlay && !reduced && !state.isHeld;

  useEffect(
    () => () => {
      clearTimeout(resume.current);
      clearTimeout(clear.current);
    },
    [],
  );

  const hold = () => {
    clearTimeout(resume.current);

    if (!state.isHeld) {
      update({ isHeld: true });
    }

    resume.current = setTimeout(() => {
      update({ isHeld: false });
    }, RESUME_DELAY);
  };

  const setOpen = (isOpen: boolean) => {
    hold();
    update({ isOpen, notice: null });
    onOpenChange?.(isOpen);
  };

  const copy = async (field: ProtocolField) => {
    hold();
    const isCopied = await write(field.value);
    clearTimeout(clear.current);
    update({ notice: { isCopied, label: field.label } });

    clear.current = setTimeout(
      () => {
        update({ notice: null });
      },
      isCopied ? COPIED_FOR : SELECTED_FOR,
    );

    if (isCopied) {
      onCopy?.(field);
    }
  };

  const swing = useEffectEvent(() => {
    if (!document.hidden) {
      update({ isOpen: !state.isOpen });
    }
  });

  useEffect(() => {
    if (!isTouring) {
      return () => null;
    }

    const timer = setInterval(swing, (state.isOpen ? openFor : closedFor) * 1000);

    return () => {
      clearInterval(timer);
    };
  }, [closedFor, isTouring, openFor, state.isOpen]);

  return { copy, hold, isOpen: state.isOpen, isTouring, notice: state.notice, setOpen };
};
