import type { ReactNode } from "react";

import { FrameGutters } from "#/components/frame-gutters.tsx";

/** The page column between two gutters. `rule-t` and `rule-b` inside it cross both. */
export const BlueprintFrame = ({ children }: { children: ReactNode }) => (
  <div className="relative isolate mx-auto max-w-360 lg:px-10">
    <FrameGutters />
    {children}
  </div>
);
