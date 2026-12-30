"use client";

import type { ComponentProps } from "react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Menu } from "lucide-react";
import { cn } from "cn";

export interface SiteHeaderProps {
  brand: string;
  links: readonly string[];
}

const linkStyle =
  "rounded-sm outline-0 outline-offset-4 outline-[#111] transition-colors duration-200 hover:text-[#111] focus-visible:text-[#111] focus-visible:outline-2";

export const SiteHeader = ({
  brand,
  links,
  className,
  ...props
}: SiteHeaderProps & Omit<ComponentProps<"header">, "children" | keyof SiteHeaderProps>) => (
  <header
    data-slot="site-header"
    className={cn(
      "absolute inset-x-10 top-10 z-20 flex items-center justify-between max-md:inset-x-5 max-md:top-5",
      className,
    )}
    {...props}
  >
    <a
      className="min-w-20 rounded-sm font-[Gaegu,cursive] text-[28px] leading-9 font-bold tracking-[-1px] text-[#111] outline-0 outline-offset-4 outline-[#111] focus-visible:outline-2"
      href="#top"
    >
      {brand}
    </a>
    <nav
      aria-label="Main"
      className="flex gap-8 text-[13px] font-medium text-[#757575] max-md:hidden"
    >
      {links.map((link) => (
        <a key={link} className={linkStyle} href="#top">
          {link}
        </a>
      ))}
    </nav>
    <span className="w-20 max-md:hidden" />
    <MenuPrimitive.Root modal={false}>
      <MenuPrimitive.Trigger
        aria-label="Menu"
        className="grid size-11 cursor-pointer place-items-center rounded-full bg-[#f5f5f5] text-[#111] outline-0 outline-offset-2 outline-[#111] focus-visible:outline-2 data-popup-open:bg-[#eaeaea] md:hidden"
      >
        <Menu className="size-4.5" strokeWidth={2.5} />
      </MenuPrimitive.Trigger>
      <MenuPrimitive.Portal>
        <MenuPrimitive.Positioner align="end" className="z-50" sideOffset={8}>
          <MenuPrimitive.Popup className="w-44 origin-(--transform-origin) rounded-3xl bg-white p-2 font-[Inter,system-ui,sans-serif] shadow-[0_20px_50px_rgb(0_0_0/0.14)] outline-0 transition-[scale,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            {links.map((link) => (
              <MenuPrimitive.LinkItem
                key={link}
                closeOnClick
                className="block rounded-2xl px-4 py-3 text-sm font-medium text-[#111] outline-0 data-highlighted:bg-[#f5f5f5]"
                href="#top"
              >
                {link}
              </MenuPrimitive.LinkItem>
            ))}
          </MenuPrimitive.Popup>
        </MenuPrimitive.Positioner>
      </MenuPrimitive.Portal>
    </MenuPrimitive.Root>
  </header>
);
