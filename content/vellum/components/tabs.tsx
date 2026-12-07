"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

/** Switches between views; a pressed-ink pill slides under the chosen tab. */
export const Tabs = <T extends string>({
  label,
  tabs,
  value,
  onValueChange,
  className,
  children,
}: {
  label: string;
  tabs: readonly { value: T; label: string }[];
  value: T;
  onValueChange: (value: T) => void;
  className?: string;
  children?: ReactNode;
}) => (
  <TabsPrimitive.Root
    className={className}
    data-slot="tabs"
    onValueChange={(next) => {
      const tab = tabs.find((entry) => entry.value === next);

      if (tab) {
        onValueChange(tab.value);
      }
    }}
    value={value}
  >
    <TabsPrimitive.List activateOnFocus aria-label={label} className="v-tabs" data-slot="tabs-list">
      <TabsPrimitive.Indicator className="v-tab-mark" data-slot="tabs-indicator" />
      {tabs.map((tab) => (
        <TabsPrimitive.Tab
          className="v-tab"
          data-slot="tabs-trigger"
          key={tab.value}
          value={tab.value}
        >
          {tab.label}
        </TabsPrimitive.Tab>
      ))}
    </TabsPrimitive.List>
    {children === undefined ? null : (
      <TabsPrimitive.Panel data-slot="tabs-content" value={value}>
        {children}
      </TabsPrimitive.Panel>
    )}
  </TabsPrimitive.Root>
);
