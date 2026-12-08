import type { ReactNode } from "react";

import { FrameGutters } from "#/components/frame-gutters.tsx";

export const SiteFrame = ({ children }: { children: ReactNode }) => (
  <section className="shadow-border mx-auto max-w-[1440px] shadow-[0_0_0_1px]">{children}</section>
);

/** The page column between two gutters. `rule-t` and `rule-b` inside it cross both. */
export const BlueprintFrame = ({ children }: { children: ReactNode }) => (
  <div className="relative isolate mx-auto max-w-[1440px] lg:px-10">
    <FrameGutters />
    {children}
  </div>
);
