"use client";

import { useMediaQuery } from "./use-media-query.ts";

export const useIsMobile = () => useMediaQuery("(max-width: 767px)");
