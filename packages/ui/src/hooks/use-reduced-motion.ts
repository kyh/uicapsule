"use client";

import { useMediaQuery } from "./use-media-query.ts";

/** The viewer's reduced-motion preference, kept current; false on the server. */
export const useReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");
