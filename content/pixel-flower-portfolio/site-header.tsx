"use client";

import type { ComponentProps } from "react";
import { Menu } from "@base-ui/react/menu";
import { cn } from "cn";

import { workKinds } from "./content";
import type { WorkFilter } from "./content";

const link =
  "group relative cursor-pointer py-1 outline-0 transition-colors duration-300 hover:text-(--pf-accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white data-popup-open:text-(--pf-accent)";

const underline =
  "absolute bottom-0 left-0 h-0.5 w-full origin-left scale-x-0 bg-(--pf-accent) transition-transform duration-300 group-hover:scale-x-100 group-data-popup-open:scale-x-100 motion-reduce:transition-none";

interface OwnProps {
  edition: string;
  onPickWork: (filter: WorkFilter) => void;
  socials: string[];
}

type SiteHeaderProps = Omit<ComponentProps<"header">, keyof OwnProps> & OwnProps;

export const SiteHeader = ({
  className,
  edition,
  onPickWork,
  socials,
  ...props
}: SiteHeaderProps) => (
  <header
    data-slot="site-header"
    className={cn(
      "relative z-30 flex w-full items-center justify-between px-6 py-8 @3xl/page:px-12",
      className,
    )}
    {...props}
  >
    <p className="hidden text-xs tracking-[0.2em] uppercase opacity-70 @3xl/page:block">
      {edition}
    </p>
    <nav
      aria-label="Main"
      className="flex flex-1 items-center justify-center gap-6 text-sm font-bold tracking-wide @3xl/page:gap-12 @3xl/page:text-base"
    >
      <Menu.Root modal={false}>
        <Menu.Trigger openOnHover delay={40} className={cn(link, "flex items-center gap-1")}>
          WORKS
          <span aria-hidden="true" className="text-xs">
            ▼
          </span>
          <span className={underline} />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner align="start" sideOffset={8} className="z-50">
            <Menu.Popup className="min-w-[200px] origin-(--transform-origin) rounded-sm border border-white/10 bg-(--pf-deep,#003399) font-[Space_Mono,ui-monospace,monospace] text-sm font-bold text-white shadow-xl outline-0 transition duration-200 data-ending-style:-translate-y-1 data-ending-style:opacity-0 data-starting-style:-translate-y-1 data-starting-style:opacity-0 motion-reduce:transition-none">
              {workKinds.map(({ label, value }) => (
                <Menu.Item
                  key={value}
                  onClick={() => {
                    onPickWork(value);
                  }}
                  className="cursor-pointer px-5 py-3 uppercase outline-0 transition-colors duration-150 data-highlighted:bg-[#FDE047] data-highlighted:text-[#1e3a8a]"
                >
                  {label}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <a href="#about" className={link}>
        ABOUT
        <span className={underline} />
      </a>
      <a href="#contact" className={link}>
        CONTACT
        <span className={underline} />
      </a>
    </nav>
    <ul className="hidden gap-4 opacity-70 @3xl/page:flex">
      {socials.map((social) => (
        <li key={social}>
          <a
            href="#contact"
            className="outline-0 transition-colors hover:text-(--pf-accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            {social}
          </a>
        </li>
      ))}
    </ul>
  </header>
);
