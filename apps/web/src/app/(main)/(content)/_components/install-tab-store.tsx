"use client";

import type { ReactNode } from "react";
import { createContext, use, useSyncExternalStore } from "react";

import type { InstallTab } from "./install-tab.ts";
import { INSTALL_TAB_COOKIE } from "./install-tab.ts";

const COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

const InstallTabContext = createContext<Promise<InstallTab>>(Promise.resolve("install"));

/** Hands the server's read of the install tab cookie to every install box below it. */
export const InstallTabProvider = ({
  tab,
  children,
}: {
  tab: Promise<InstallTab>;
  children: ReactNode;
}) => <InstallTabContext value={tab}>{children}</InstallTabContext>;

const listeners = new Set<() => void>();
let picked: InstallTab | null = null;

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => listeners.delete(listener);
};

const saveInstallTab = async (tab: InstallTab) => {
  try {
    await cookieStore.set({
      expires: Date.now() + COOKIE_MAX_AGE_MS,
      name: INSTALL_TAB_COOKIE,
      path: "/",
      sameSite: "lax",
      value: tab,
    });
  } catch (error) {
    console.warn("The install tab was not saved:", error);
  }
};

const setInstallTab = (tab: InstallTab) => {
  picked = tab;
  void saveInstallTab(tab);

  for (const listener of listeners) {
    listener();
  }
};

/**
 * The install box's tab: the cookie the server read until one is picked, then the pick, shared by
 * every component in the workspace. Suspends until the cookie is read.
 */
export const useInstallTab = () => {
  const saved = use(use(InstallTabContext));

  const tab = useSyncExternalStore(
    subscribe,
    () => picked ?? saved,
    () => saved,
  );

  return [tab, setInstallTab] as const;
};
