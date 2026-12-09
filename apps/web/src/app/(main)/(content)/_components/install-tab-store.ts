"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";

export const INSTALL_TABS = ["install", "download", "prompt"] as const;

export const installTabSchema = z.enum(INSTALL_TABS);

type InstallTab = z.infer<typeof installTabSchema>;

const STORAGE_KEY = "uicapsule:install-tab";
const DEFAULT_TAB: InstallTab = "install";

const listeners = new Set<() => void>();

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
    notify();
  }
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

const setInstallTab = (value: InstallTab) => {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    return;
  }

  notify();
};

/** The install box's tab, remembered across components, reloads and browser tabs. */
export const useInstallTab = () =>
  [useSyncExternalStore(subscribe, readTab, getServerSnapshot), setInstallTab] as const;
