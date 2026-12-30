"use client";

import { useReducer, useRef } from "react";

import type { DialSection } from "./dial-sections";

interface DialMenuState {
  open: string | null;
  picks: Readonly<Record<string, string>>;
}

type DialMenuAction =
  | { entry: string; section: string; type: "pick" }
  | { type: "open"; value: string | null };

const reduceMenu = (state: DialMenuState, action: DialMenuAction) =>
  action.type === "open"
    ? { ...state, open: action.value }
    : { ...state, picks: { ...state.picks, [action.section]: action.entry } };

interface UseDialMenuInput {
  defaultValue?: string | null;
  onEntryChange?: (section: string, entry: string) => void;
  onValueChange?: (section: string | null) => void;
  sections: readonly DialSection[];
  value?: string | null;
}

export const useDialMenu = ({
  defaultValue,
  onEntryChange,
  onValueChange,
  sections,
  value,
}: UseDialMenuInput) => {
  const lastOpen = useRef<string | null>(null);
  const [state, dispatch] = useReducer(reduceMenu, { open: defaultValue ?? null, picks: {} });
  const requested = value === undefined ? state.open : value;
  const openIndex = sections.findIndex((section) => section.id === requested);
  const openSection = sections[openIndex];
  const open = openSection?.id ?? null;

  const show = (section: string | null) => {
    if (section !== open) {
      lastOpen.current = section ?? open;
      dispatch({ type: "open", value: section });
      onValueChange?.(section);
    }
  };

  const entryOf = (section: DialSection) =>
    state.picks[section.id] ?? section.defaultEntry ?? section.entries[0]?.id ?? "";

  const entryIndex = (section: DialSection) =>
    Math.max(
      0,
      section.entries.findIndex(({ id }) => id === entryOf(section)),
    );

  const pick = (section: DialSection, entry: string) => {
    dispatch({ entry, section: section.id, type: "pick" });
    onEntryChange?.(section.id, entry);
  };

  return {
    entryIndex,
    entryOf,
    nextEntry: () => {
      if (openSection) {
        const next =
          openSection.entries[(entryIndex(openSection) + 1) % openSection.entries.length];

        if (next) {
          pick(openSection, next.id);
        }
      }
    },
    open,
    openIndex,
    openSection,
    pick,
    show,
    toggle: () => {
      show(open === null ? (lastOpen.current ?? sections[0]?.id ?? null) : null);
    },
  };
};
