import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import "./accordion.css";

export const AccordionItem = ({
  title,
  open,
  onOpenChange,
  children,
}: {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) => (
  <CollapsiblePrimitive.Root
    className="cl-acc"
    data-open={open || undefined}
    data-slot="accordion-item"
    onOpenChange={onOpenChange}
    open={open}
  >
    <h4 className="cl-acc__heading">
      <CollapsiblePrimitive.Trigger className="cl-acc__trigger" data-slot="accordion-trigger">
        {title}
        <ChevronDown aria-hidden size={16} strokeWidth={1.75} />
      </CollapsiblePrimitive.Trigger>
    </h4>
    <CollapsiblePrimitive.Panel className="cl-acc__panel" data-slot="accordion-content">
      <div className="cl-acc__inner">{children}</div>
    </CollapsiblePrimitive.Panel>
  </CollapsiblePrimitive.Root>
);
