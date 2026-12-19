"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import type { ComponentProps, ReactNode } from "react";
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";

import { cn } from "cn";
import { Button } from "#/components/button.tsx";

const AlertDialog = ({ ...props }: AlertDialogPrimitive.Root.Props) => (
  <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />
);

const AlertDialogTrigger = ({ ...props }: AlertDialogPrimitive.Trigger.Props) => (
  <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />
);

const AlertDialogPortal = ({ ...props }: AlertDialogPrimitive.Portal.Props) => (
  <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal" {...props} />
);

const AlertDialogOverlay = ({ className, ...props }: AlertDialogPrimitive.Backdrop.Props) => (
  <AlertDialogPrimitive.Backdrop
    data-slot="alert-dialog-overlay"
    className={cn(
      "fixed inset-0 isolate z-50 bg-black/10 duration-100 dark:bg-black/50 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
      className,
    )}
    {...props}
  />
);

const AlertDialogContent = ({
  className,
  size = "default",
  ...props
}: AlertDialogPrimitive.Popup.Props & {
  size?: "default" | "sm";
}) => (
  <AlertDialogPortal>
    <AlertDialogOverlay />
    <AlertDialogPrimitive.Popup
      data-slot="alert-dialog-content"
      data-size={size}
      className={cn(
        "group/alert-dialog-content fixed top-1/2 left-1/2 z-50 grid w-full -translate-x-1/2 -translate-y-1/2 max-h-[calc(100dvh-2rem)] overflow-y-auto gap-6 rounded-xl bg-popover p-6 text-popover-foreground shadow-popup duration-100 outline-hidden data-[size=default]:max-w-xs data-[size=sm]:max-w-xs data-[size=default]:sm:max-w-lg data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
        className,
      )}
      {...props}
    />
  </AlertDialogPortal>
);

const AlertDialogHeader = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    data-slot="alert-dialog-header"
    className={cn(
      "grid grid-rows-[auto_1fr] place-items-center gap-1.5 text-center has-data-[slot=alert-dialog-media]:grid-rows-[auto_auto_1fr] has-data-[slot=alert-dialog-media]:gap-x-6 sm:group-data-[size=default]/alert-dialog-content:place-items-start sm:group-data-[size=default]/alert-dialog-content:text-left sm:group-data-[size=default]/alert-dialog-content:has-data-[slot=alert-dialog-media]:grid-rows-[auto_1fr]",
      className,
    )}
    {...props}
  />
);

const AlertDialogFooter = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    data-slot="alert-dialog-footer"
    className={cn(
      "flex flex-col-reverse gap-2 group-data-[size=sm]/alert-dialog-content:grid group-data-[size=sm]/alert-dialog-content:grid-cols-2 sm:flex-row sm:justify-end",
      className,
    )}
    {...props}
  />
);

const AlertDialogMedia = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    data-slot="alert-dialog-media"
    className={cn(
      "mb-2 inline-flex size-16 items-center justify-center rounded-md bg-muted sm:group-data-[size=default]/alert-dialog-content:row-span-2 *:[svg:not([class*='size-'])]:size-8",
      className,
    )}
    {...props}
  />
);

const AlertDialogTitle = ({
  className,
  ...props
}: ComponentProps<typeof AlertDialogPrimitive.Title>) => (
  <AlertDialogPrimitive.Title
    data-slot="alert-dialog-title"
    className={cn(
      "font-heading text-lg font-medium sm:group-data-[size=default]/alert-dialog-content:group-has-data-[slot=alert-dialog-media]/alert-dialog-content:col-start-2",
      className,
    )}
    {...props}
  />
);

const AlertDialogDescription = ({
  className,
  ...props
}: ComponentProps<typeof AlertDialogPrimitive.Description>) => (
  <AlertDialogPrimitive.Description
    data-slot="alert-dialog-description"
    className={cn(
      "text-sm text-balance text-muted-foreground md:text-pretty *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
      className,
    )}
    {...props}
  />
);

const AlertDialogCancel = ({
  className,
  variant = "outline",
  size = "default",
  ...props
}: AlertDialogPrimitive.Close.Props & Pick<ComponentProps<typeof Button>, "variant" | "size">) => (
  <AlertDialogPrimitive.Close
    data-slot="alert-dialog-cancel"
    className={cn(className)}
    render={<Button variant={variant} size={size} />}
    {...props}
  />
);

export {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};

/**
 * Imperative global alert dialog. Call `alertDialog.open(title, options)` from
 * anywhere; render <GlobalAlertDialog /> once at the root.
 */
export interface AlertState {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  action?: {
    hidden?: boolean;
    label?: ReactNode;
    onClick?: () => void | Promise<void>;
  };
  cancel?: {
    hidden?: boolean;
    label?: ReactNode;
    onClick?: () => void | Promise<void>;
  };
}

type Listener = () => void;

const initialAlertState: AlertState = { open: false, title: "" };
const initialListeners: Listener[] = [];

const alertDialogStore = {
  emitChange: () => {
    for (const listener of alertDialogStore.listeners) {
      listener();
    }
  },
  getSnapshot: () => alertDialogStore.state,
  listeners: initialListeners,
  state: initialAlertState,
  subscribe: (listener: Listener) => {
    alertDialogStore.listeners.push(listener);

    return () => {
      alertDialogStore.listeners = alertDialogStore.listeners.filter((l) => l !== listener);
    };
  },
};

export const alertDialog = {
  close: () => {
    alertDialogStore.state = { ...alertDialogStore.state, open: false };
    alertDialogStore.emitChange();
  },
  open: (title: ReactNode, options: Omit<AlertState, "open" | "title">) => {
    alertDialogStore.state = { open: true, title, ...options };
    alertDialogStore.emitChange();
  },
};

const settle = async (onClick: (() => void | Promise<void>) | undefined, onSettled: () => void) => {
  try {
    await onClick?.();
  } finally {
    onSettled();
    alertDialog.close();
  }
};

export const GlobalAlertDialog = () => {
  const [pending, setPending] = useState<"action" | "cancel" | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  const alertState = useSyncExternalStore(
    alertDialogStore.subscribe,
    alertDialogStore.getSnapshot,
    alertDialogStore.getSnapshot,
  );

  const runAndClose = (
    onClick: (() => void | Promise<void>) | undefined,
    action: "action" | "cancel",
  ) => {
    if (pending) {
      return;
    }

    setPending(action);
    void settle(onClick, () => {
      setPending(null);
    });
  };

  const onOpenChange = (open: boolean) => {
    if (pending) {
      return;
    }

    if (!open) {
      runAndClose(alertState.cancel?.onClick, "cancel");
    }
  };

  const onConfirm = () => {
    runAndClose(alertState.action?.onClick, "action");
  };

  return (
    <AlertDialog open={alertState.open} onOpenChange={onOpenChange}>
      <AlertDialogContent initialFocus={cancelRef}>
        <AlertDialogHeader>
          <AlertDialogTitle>{alertState.title}</AlertDialogTitle>
        </AlertDialogHeader>
        {Boolean(alertState.description) && (
          <AlertDialogDescription>{alertState.description}</AlertDialogDescription>
        )}
        <AlertDialogFooter>
          {alertState.action?.hidden !== true && (
            <Button
              onClick={onConfirm}
              loading={pending === "action"}
              disabled={pending === "cancel"}
            >
              {alertState.action?.label ?? "Confirm"}
            </Button>
          )}
          {alertState.cancel?.hidden !== true && (
            <Button
              ref={cancelRef}
              variant="secondary"
              onClick={() => {
                onOpenChange(false);
              }}
              loading={pending === "cancel"}
              disabled={pending === "action"}
            >
              {alertState.cancel?.label ?? "Close"}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
