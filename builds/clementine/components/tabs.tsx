import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

import "./tabs.css";

interface TabsProps<T extends string> {
  label: string;
  tabs: readonly { value: T; label: string; panel: ReactNode }[];
  value: T;
  onValueChange: (value: T) => void;
}

export const Tabs = <T extends string>({ label, tabs, value, onValueChange }: TabsProps<T>) => (
  <TabsPrimitive.Root
    className="cl-tabs"
    data-slot="tabs"
    onValueChange={(next) => {
      const tab = tabs.find((entry) => entry.value === next);

      if (tab) {
        onValueChange(tab.value);
      }
    }}
    value={value}
  >
    <TabsPrimitive.List
      activateOnFocus
      aria-label={label}
      className="cl-tabs__list"
      data-slot="tabs-list"
    >
      {tabs.map((tab) => (
        <TabsPrimitive.Tab
          className="cl-tabs__tab"
          data-slot="tabs-trigger"
          key={tab.value}
          value={tab.value}
        >
          {tab.label}
        </TabsPrimitive.Tab>
      ))}
    </TabsPrimitive.List>
    {tabs.map((tab) => (
      <TabsPrimitive.Panel
        className="cl-tabs__panel"
        data-slot="tabs-content"
        key={tab.value}
        value={tab.value}
      >
        {tab.panel}
      </TabsPrimitive.Panel>
    ))}
  </TabsPrimitive.Root>
);
