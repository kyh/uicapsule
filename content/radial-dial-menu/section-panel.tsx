"use client";

import type { CSSProperties, ComponentProps } from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Tabs } from "@base-ui/react/tabs";
import { cn } from "cn";

import type { DialSection } from "./dial-sections";

import type { DialLayout } from "./dial-layout";

import { PANEL_WIDTH, ROW_GAP, ROW_HEIGHT, STACK_GUTTER } from "./dial-layout";

interface SectionPanelProps {
  accentColor: string;
  entry: string;
  onEntryChange: (entry: string) => void;
  section: DialSection;
}

const SectionPanel = ({
  accentColor,
  entry,
  onEntryChange,
  section,
  className,
  ...props
}: SectionPanelProps & Omit<ComponentProps<"div">, keyof SectionPanelProps | "defaultValue">) => (
  <RadioGroup
    data-slot="radial-dial-menu-panel"
    aria-label={section.label}
    {...props}
    className={cn("flex flex-col", className)}
    style={{ gap: ROW_GAP }}
    value={entry}
    onValueChange={onEntryChange}
  >
    {section.entries.map(({ icon: Icon, id, label }, index) => {
      const stagger: CSSProperties & Record<"--stagger", string> = {
        "--stagger": `${String(index * 45)}ms`,
      };

      return (
        <div
          key={id}
          className="transition-[opacity,translate] delay-(--stagger) duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] group-data-ending-style/panel:opacity-0 group-data-ending-style/panel:delay-0 group-data-starting-style/panel:-translate-x-4 group-data-starting-style/panel:opacity-0 motion-reduce:transition-none"
          style={stagger}
        >
          <Radio.Root
            value={id}
            nativeButton
            render={<button type="button" aria-label={label} />}
            data-slot="radial-dial-menu-entry"
            className="group/entry flex w-full cursor-pointer items-center gap-3 rounded-xl border border-white/8 bg-[rgb(30_30_35/0.7)] p-3 text-left opacity-60 shadow-[0_4px_30px_rgb(0_0_0/0.3)] outline-0 backdrop-blur-md transition-[opacity,background-color,border-color,scale] duration-200 hover:bg-white/10 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70 active:scale-98 data-checked:border-white/20 data-checked:bg-white/10 data-checked:opacity-100 motion-reduce:transition-none"
            style={{ height: ROW_HEIGHT }}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors duration-200 group-data-checked/entry:bg-white/10 group-data-checked/entry:text-white">
              <Icon className="size-[18px]" strokeWidth={1.6} />
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-300 group-data-checked/entry:text-white">
              {label}
            </span>
            <span
              aria-hidden
              className="mr-1 size-1.5 shrink-0 scale-0 rounded-full transition-[scale] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-data-checked/entry:scale-100"
              style={{ backgroundColor: accentColor, boxShadow: `0 0 8px ${accentColor}` }}
            />
          </Radio.Root>
        </div>
      );
    })}
  </RadioGroup>
);

interface SectionPanelsProps {
  accentColor: string;
  entryOf: (section: DialSection) => string;
  layout: DialLayout;
  onPick: (section: DialSection, entry: string) => void;
  sections: readonly DialSection[];
}

export const SectionPanels = ({
  accentColor,
  entryOf,
  layout,
  onPick,
  sections,
}: SectionPanelsProps) =>
  sections.map((section) => (
    <Tabs.Panel
      key={section.id}
      value={section.id}
      tabIndex={-1}
      className="group/panel absolute right-0 z-10 flex flex-col justify-center outline-0 transition-opacity duration-150 data-ending-style:opacity-0"
      style={
        layout.stacked
          ? { left: STACK_GUTTER, top: layout.panelTop }
          : { height: layout.height, width: PANEL_WIDTH }
      }
    >
      <SectionPanel
        accentColor={accentColor}
        entry={entryOf(section)}
        onEntryChange={(entry) => {
          onPick(section, entry);
        }}
        section={section}
      />
    </Tabs.Panel>
  ));
