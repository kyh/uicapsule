import type { ComponentProps } from "react";

/** One feature in a ruled list beside a demo; pressing it plays that feature's demo. */
export const FeatureButton = (props: Omit<ComponentProps<"button">, "className" | "type">) => (
  <button
    type="button"
    className="group focus-visible:ring-ring/50 relative flex flex-col border-l py-3 pl-5 text-left outline-none focus-visible:ring-3"
    {...props}
  />
);
