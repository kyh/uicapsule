"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useRef, useState } from "react";
import type { ReactNode } from "react";

import { Panel, ShellFoot } from "./card";

/** Asks for a decision over the scrim: a shell settling from 0.97, lifted by its ring. */
export const Dialog = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  meta,
  role = "dialog",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer: ReactNode;
  meta?: ReactNode;
  role?: "dialog" | "alertdialog";
}) => {
  const [wrap, setWrap] = useState<HTMLSpanElement | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const hasDescription = Boolean(description);

  return (
    <DialogPrimitive.Root onOpenChange={onOpenChange} open={open}>
      <span className="v-portal" data-slot="dialog" ref={setWrap}>
        {wrap ? (
          <DialogPrimitive.Portal container={wrap} keepMounted>
            <DialogPrimitive.Backdrop className="v-scrim" data-slot="dialog-overlay" />
            <DialogPrimitive.Viewport className="v-dialog-viewport">
              <DialogPrimitive.Popup
                className="v-shell v-dialog"
                data-slot="dialog-content"
                initialFocus={() =>
                  box.current?.querySelector<HTMLElement>("[data-autofocus]") ?? true
                }
                ref={box}
                role={role}
              >
                <Panel>
                  <div className="v-dialog-body">
                    <DialogPrimitive.Title className="v-heading-sm" data-slot="dialog-title">
                      {title}
                    </DialogPrimitive.Title>
                    {hasDescription && (
                      <DialogPrimitive.Description
                        className="v-body-sm v-t2"
                        data-slot="dialog-description"
                        render={<div />}
                      >
                        {description}
                      </DialogPrimitive.Description>
                    )}
                    {children}
                  </div>
                </Panel>
                <ShellFoot meta={meta}>{footer}</ShellFoot>
              </DialogPrimitive.Popup>
            </DialogPrimitive.Viewport>
          </DialogPrimitive.Portal>
        ) : null}
      </span>
    </DialogPrimitive.Root>
  );
};
