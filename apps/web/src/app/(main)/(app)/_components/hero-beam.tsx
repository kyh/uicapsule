"use client";

import { BorderBeam } from "border-beam";
import { useTheme } from "next-themes";

/** A beam of color that runs along the bottom edge of the box it fills, while `playing`. */
export const HeroBeam = ({ playing }: { playing: boolean }) => {
  const { resolvedTheme } = useTheme();

  return (
    <BorderBeam
      size="line"
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      active={playing}
      borderRadius={24}
      className="size-full"
    >
      <span className="block size-full" />
    </BorderBeam>
  );
};
