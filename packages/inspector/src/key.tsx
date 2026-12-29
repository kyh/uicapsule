/* oxlint-disable outtrue/no-rebuilt-primitives -- drawn over other people's pages from the inspector's own stylesheet, where packages/ui and Tailwind don't reach */
import type { ReactNode } from "react";

/** A key's name in a hint or a tooltip, styled by the text around it. */
export const Key = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>;
