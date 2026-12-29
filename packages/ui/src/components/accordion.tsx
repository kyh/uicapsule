"use client";

import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { PlusIcon } from "lucide-react";

import { CapText } from "#/components/cap-text.tsx";
import { cn } from "cn";

const Accordion = ({ className, ...props }: AccordionPrimitive.Root.Props) => (
  <AccordionPrimitive.Root
    data-slot="accordion"
    className={cn("flex w-full flex-col divide-y", className)}
    {...props}
  />
);

const AccordionItem = ({ ...props }: AccordionPrimitive.Item.Props) => (
  <AccordionPrimitive.Item data-slot="accordion-item" {...props} />
);

/** The row that opens an item, inside its heading. `id` lands on the heading, so a link can reach it. */
const AccordionTrigger = ({
  className,
  children,
  id,
  ...props
}: AccordionPrimitive.Trigger.Props) => (
  <AccordionPrimitive.Header id={id} className="flex">
    <AccordionPrimitive.Trigger
      data-slot="accordion-trigger"
      className={cn(
        "group/accordion-trigger focus-visible:ring-ring/50 flex flex-1 items-center justify-between gap-4 rounded-sm py-4 text-left font-medium outline-none focus-visible:ring-3",
        className,
      )}
      {...props}
    >
      <CapText>{children}</CapText>
      <PlusIcon
        aria-hidden="true"
        className="text-muted-foreground size-4 shrink-0 transition-transform duration-200 ease-out-quint group-data-panel-open/accordion-trigger:rotate-45"
      />
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>
);

const AccordionContent = ({ className, children, ...props }: AccordionPrimitive.Panel.Props) => (
  <AccordionPrimitive.Panel
    data-slot="accordion-content"
    className="h-(--accordion-panel-height) overflow-hidden transition-[height] duration-200 ease-out-quint data-ending-style:h-0 data-starting-style:h-0"
    {...props}
  >
    <div className={cn("pb-5", className)}>{children}</div>
  </AccordionPrimitive.Panel>
);

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger };
