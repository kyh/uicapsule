"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { siteConfig } from "#/lib/site-config.ts";

const slugFromPath = (pathname: string) =>
  /^\/ui\/(?<slug>[^/]+)\/?$/u.exec(pathname)?.groups?.slug;

const selectComponent = (slug: string) => {
  const path = `/ui/${slug}`;

  if (window.location.pathname !== path) {
    window.history.pushState(null, "", path);
  }
};

/**
 * The workspace's component lives in the URL. Selecting one pushes `/ui/<slug>` with the native
 * History API, which Next folds into its router, so `usePathname` follows it and Back and Forward
 * without a route remount, and the preview frame swaps in place. The title is set by hand because
 * a pushed entry never runs the page's `generateMetadata`.
 */
export const useWorkspaceHistory = (initialSlug: string, title: string | undefined) => {
  const slug = slugFromPath(usePathname()) ?? initialSlug;

  useEffect(() => {
    if (title !== undefined) {
      document.title = `${title} | ${siteConfig.name}`;
    }
  }, [title]);

  return { select: selectComponent, slug };
};
