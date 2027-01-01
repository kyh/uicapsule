"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";

import { CapText } from "#/components/cap-text.tsx";
import { cn } from "cn";

const Tabs = ({ className, ...props }: TabsPrimitive.Root.Props) => (
  <TabsPrimitive.Root
    data-slot="tabs"
    className={cn("flex flex-col gap-2", className)}
    {...props}
  />
);

const tabsListVariants = cva(
  "group/tabs-list text-muted-foreground relative inline-flex w-fit max-w-full items-center",
  {
    defaultVariants: { variant: "pill" },
    variants: {
      variant: {
        ghost: "h-7 gap-0.5",
        line: "w-full gap-6",
        pill: "bg-muted h-10 [scrollbar-width:none] overflow-x-auto rounded-full p-1",
      },
    },
  },
);

/** `pill` raises the open tab on a grey track, `ghost` tints it inside a toolbar, `line` underlines it. */
const TabsList = ({
  className,
  variant = "pill",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) => (
  <TabsPrimitive.List
    data-slot="tabs-list"
    data-variant={variant}
    className={cn(tabsListVariants({ variant }), className)}
    {...props}
  />
);

const TabsIndicator = ({ className, ...props }: TabsPrimitive.Indicator.Props) => (
  <TabsPrimitive.Indicator
    data-slot="tabs-indicator"
    className={cn(
      "pointer-events-none absolute left-0 w-(--active-tab-width) translate-x-(--active-tab-left) transition-[translate,width,height] duration-200 ease-out-quint",
      "not-group-data-[variant=line]/tabs-list:top-0 not-group-data-[variant=line]/tabs-list:h-(--active-tab-height) not-group-data-[variant=line]/tabs-list:translate-y-(--active-tab-top)",
      "group-data-[variant=pill]/tabs-list:bg-card group-data-[variant=pill]/tabs-list:rounded-full group-data-[variant=pill]/tabs-list:shadow-(--surface-outline) dark:group-data-[variant=pill]/tabs-list:bg-foreground/10",
      "group-data-[variant=ghost]/tabs-list:bg-foreground/8 group-data-[variant=ghost]/tabs-list:rounded-md",
      "group-data-[variant=line]/tabs-list:bg-foreground group-data-[variant=line]/tabs-list:-bottom-px group-data-[variant=line]/tabs-list:h-0.5",
      className,
    )}
    {...props}
  />
);

const TabsTrigger = ({ className, children, ...props }: TabsPrimitive.Tab.Props) => (
  <TabsPrimitive.Tab
    data-slot="tabs-trigger"
    className={cn(
      "control-pad [--icon:--spacing(4)] hover:text-foreground data-active:text-foreground focus-visible:ring-ring/50 relative inline-flex shrink-0 items-center justify-center gap-1.5 text-sm whitespace-nowrap transition-[color,box-shadow] outline-none focus-visible:ring-3 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-(--icon)",
      "group-data-[variant=pill]/tabs-list:h-(--h) group-data-[variant=pill]/tabs-list:rounded-(--r) group-data-[variant=pill]/tabs-list:px-(--pad-label) group-data-[variant=pill]/tabs-list:has-data-[icon=inline-start]:pl-(--pad-icon) group-data-[variant=pill]/tabs-list:[--h:--spacing(8)] group-data-[variant=pill]/tabs-list:[--px:--spacing(3)] group-data-[variant=pill]/tabs-list:[--r:calc(var(--h)/2)]",
      "group-data-[variant=ghost]/tabs-list:h-(--h) group-data-[variant=ghost]/tabs-list:rounded-(--r) group-data-[variant=ghost]/tabs-list:px-(--pad-label) group-data-[variant=ghost]/tabs-list:has-data-[icon=inline-start]:pl-(--pad-icon) group-data-[variant=ghost]/tabs-list:[--h:--spacing(7)] group-data-[variant=ghost]/tabs-list:[--icon:--spacing(3.5)] group-data-[variant=ghost]/tabs-list:[--px:--spacing(2)] group-data-[variant=ghost]/tabs-list:[--r:var(--radius-md)] group-data-[variant=ghost]/tabs-list:text-xs",
      "group-data-[variant=line]/tabs-list:rounded-sm group-data-[variant=line]/tabs-list:pb-3",
      className,
    )}
    {...props}
  >
    <CapText>{children}</CapText>
  </TabsPrimitive.Tab>
);

const TabsContent = ({ className, ...props }: TabsPrimitive.Panel.Props) => (
  <TabsPrimitive.Panel
    data-slot="tabs-content"
    className={cn("flex-1 outline-none", className)}
    {...props}
  />
);

export { Tabs, TabsList, TabsIndicator, TabsTrigger, TabsContent };
