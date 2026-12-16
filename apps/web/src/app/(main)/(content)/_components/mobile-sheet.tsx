"use client";

import type { ReactNode } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui/components/drawer";

interface MobileSheetProps {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}

/** The workspace's details panel on a phone: a drawer from the bottom. */
export const MobileSheet = ({ open, title, description, onClose, children }: MobileSheetProps) => (
  <Drawer
    open={open}
    onOpenChange={(next) => {
      if (!next) {
        onClose();
      }
    }}
  >
    <DrawerContent className="bg-background">
      <DrawerHeader className="sr-only">
        <DrawerTitle>{title}</DrawerTitle>
        <DrawerDescription>{description}</DrawerDescription>
      </DrawerHeader>
      <div className="min-h-0 overflow-y-auto">{children}</div>
    </DrawerContent>
  </Drawer>
);
