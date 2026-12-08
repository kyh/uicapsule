"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { cn } from "cn";

const Gutters = ({ hatched }: { hatched: boolean }) => {
  const className = cn("absolute inset-y-0 -z-10 hidden w-10 lg:block", hatched && "hatch");

  return (
    <>
      <div aria-hidden="true" className={cn(className, "left-0 border-r")} />
      <div aria-hidden="true" className={cn(className, "right-0 border-l")} />
    </>
  );
};

const RouteGutters = () => <Gutters hatched={usePathname() !== "/"} />;

/** The frame's side columns: hatched, except on the gallery, whose filter bar already is. */
export const FrameGutters = () => (
  <Suspense fallback={<Gutters hatched />}>
    <RouteGutters />
  </Suspense>
);
