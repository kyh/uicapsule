"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";

export const INSTALL_TABS = ["install", "download", "prompt"] as const;

export const installTabSchema = z.enum(INSTALL_TABS);

type InstallTab = z.infer<typeof installTabSchema>;

const STORAGE_KEY = "uicapsule:install-tab";
const DEFAULT_TAB: InstallTab = "install";

const listeners = new Set<() => void>();
let current: InstallTab | null = null;

const readTab = () => {
  try {
    const stored = installTabSchema.safeParse(localStorage.getItem(STORAGE_KEY));

    return stored.success ? stored.data : DEFAULT_TAB;
  } catch {
    return DEFAULT_TAB;
  }
};

const notify = () => {
  for (const listener of listeners) {
    listener();
  }
};

const onStorage = (event: StorageEvent) => {
  if (event.key === STORAGE_KEY) {
    current = readTab();
    notify();
  }
};

const getSnapshot = () => {
  current ??= readTab();

  return current;
};

const subscribe = (listener: () => void) => {
  if (listeners.size === 0) {
    window.addEventListener("storage", onStorage);
  }

  listeners.add(listener);

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0) {
      window.removeEventListener("storage", onStorage);
    }
  };
};

const getServerSnapshot = () => DEFAULT_TAB;

const writeTab = (tab: InstallTab) => {
  try {
    localStorage.setItem(STORAGE_KEY, tab);

    return true;
  } catch {
    return false;
  }
};

const setInstallTab = (value: InstallTab) => {
  current = value;
  writeTab(value);
  notify();
};

/** The install box's tab, remembered across components, reloads and browser tabs. */
export const useInstallTab = () =>
  [useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot), setInstallTab] as const;
