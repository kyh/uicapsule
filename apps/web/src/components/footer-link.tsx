"use client";

import { Suspense } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

const markerClassName = "bg-primary absolute left-3 aspect-square h-1 rotate-45";

const ActiveMarker = ({ href }: { href: string }) => (
  <div className={cn(markerClassName, usePathname() === href ? "block" : "hidden")} />
);

export const FooterLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link
    href={href}
    className="hover:text-muted-foreground relative flex items-center px-6 py-2 text-sm transition lg:py-0"
  >
    <Suspense fallback={<div className={cn(markerClassName, "hidden")} />}>
      <ActiveMarker href={href} />
    </Suspense>
    {children}
  </Link>
);
