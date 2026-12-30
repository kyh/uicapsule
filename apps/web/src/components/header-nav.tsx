"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@repo/ui/components/logo";
import { cn } from "cn";
import { triggerHaptic } from "@repo/ui/lib/haptics";
import type { SearchMenu } from "#/lib/references/component-data.ts";
import { SearchButton } from "#/components/search-button.tsx";

interface HeaderNavProps {
  className?: string;
  searchEntries: SearchMenu;
  profile: ReactNode;
}

export const HeaderNav = ({ className, searchEntries, profile }: HeaderNavProps) => (
  <nav
    data-draw-header
    className={cn(
      "flex h-16 w-full grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:grid",
      className,
    )}
  >
    <div className="-ml-2 flex items-center justify-start gap-2">
      <Link
        href="/"
        aria-label="UICapsule home"
        onClick={() => {
          void triggerHaptic("selection");
        }}
      >
        <Logo />
      </Link>
    </div>
    <div data-header-search className="flex flex-1 items-center justify-center gap-2">
      <SearchButton searchEntries={searchEntries} />
    </div>
    <div className="flex items-center justify-end gap-2">{profile}</div>
  </nav>
);
