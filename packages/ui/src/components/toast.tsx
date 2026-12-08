"use client";

import { useCallback, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { CheckIcon, CircleAlertIcon, InfoIcon } from "lucide-react";

import { cn } from "cn";

import { Spinner } from "./spinner.tsx";

const MAX_VISIBLE = 3;

type ToastType = "default" | "success" | "error" | "warning" | "info" | "loading";

interface ToastOptions {
  /** Reusing an id updates that toast in place — e.g. loading → success. */
  id?: string;
  description?: ReactNode;
  /** Milliseconds before auto-dismiss. `0` keeps the toast until closed. */
  duration?: number;
}

const manager = ToastPrimitive.createToastManager();

const add = (type: ToastType, title: ReactNode, options?: ToastOptions) =>
  manager.add({
    description: options?.description,
    id: options?.id,
    timeout: options?.duration,
    title,
    type,
  });

const toast = Object.assign(
  (title: ReactNode, options?: ToastOptions) => add("default", title, options),
  {
    dismiss: (id?: string) => {
      manager.close(id);
    },
    error: (title: ReactNode, options?: ToastOptions) => add("error", title, options),
    info: (title: ReactNode, options?: ToastOptions) => add("info", title, options),
    loading: (title: ReactNode, options?: ToastOptions) =>
      add("loading", title, { duration: 0, ...options }),
    success: (title: ReactNode, options?: ToastOptions) => add("success", title, options),
    warning: (title: ReactNode, options?: ToastOptions) => add("warning", title, options),
  },
);

const TYPE_ICONS = {
  default: null,
  error: <CircleAlertIcon className="text-destructive size-5 shrink-0" />,
  info: <InfoIcon className="text-info size-4" />,
  loading: <Spinner className="text-muted-foreground size-4" />,
  success: (
    <span className="bg-success flex size-5 shrink-0 items-center justify-center rounded-full text-white">
      <CheckIcon className="size-2.5" strokeWidth={4} />
    </span>
  ),
  warning: <CircleAlertIcon className="text-warning size-4" />,
} satisfies Record<ToastType, ReactNode>;

const isToastType = (type: string | undefined): type is ToastType =>
  type !== undefined && type in TYPE_ICONS;

type Toast = ToastPrimitive.Root.ToastObject;

const ToastItem = ({
  frontWidth,
  onWidth,
  toast: toastObject,
  width,
}: {
  frontWidth: number | undefined;
  onWidth: (id: string, width: number) => void;
  toast: Toast;
  width: number | undefined;
}) => {
  const { description, id, type } = toastObject;
  const icon = isToastType(type) ? TYPE_ICONS[type] : null;
  const detailed = Boolean(description);

  const measure = useCallback(
    (content: HTMLDivElement) => {
      const observer = new ResizeObserver(() => {
        onWidth(id, content.offsetWidth);
      });

      onWidth(id, content.offsetWidth);
      observer.observe(content);

      return () => {
        observer.disconnect();
      };
    },
    [id, onWidth],
  );

  return (
    <ToastPrimitive.Root
      toast={toastObject}
      data-slot="toast"
      swipeDirection={["up", "down", "left", "right"]}
      style={({ expanded }) => ({
        width:
          expanded || width === undefined || frontWidth === undefined
            ? width
            : Math.min(width, frontWidth),
      })}
      className={cn(
        "pointer-events-auto absolute inset-x-0 top-0 z-[calc(100-var(--toast-index))] mx-auto w-fit origin-top cursor-grab rounded-[18px] bg-popover/80 text-sm text-popover-foreground shadow-toast outline-hidden backdrop-blur-md select-none active:cursor-grabbing",
        "transition-[transform,opacity,width,height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:duration-200",
        "[--enter-scale:1] [--enter-y:0px] data-ending-style:[--enter-scale:0.96] data-ending-style:[--enter-y:-8px] data-starting-style:[--enter-scale:0.98] data-starting-style:[--enter-y:-8px]",
        "[--depth-scale:calc(1-var(--toast-index)*0.03)] [--depth-y:calc(var(--toast-index)*10px)] data-expanded:[--depth-scale:1] data-expanded:[--depth-y:calc(var(--toast-offset-y)+var(--toast-index)*8px)]",
        "transform-[translate(var(--toast-swipe-movement-x),calc(var(--toast-swipe-movement-y)+var(--depth-y)+var(--enter-y)))_scale(calc(var(--depth-scale)*var(--enter-scale)))]",
        "h-(--toast-frontmost-height,auto) opacity-[calc(1-var(--toast-index)*0.15)] data-expanded:h-(--toast-height,auto) data-expanded:opacity-100",
        "data-limited:opacity-0 data-starting-style:opacity-0 data-ending-style:opacity-0",
        "after:absolute after:inset-x-0 after:top-full after:h-2.5",
        "focus-visible:ring-3 focus-visible:ring-ring/50",
      )}
    >
      <ToastPrimitive.Content className="h-full overflow-hidden rounded-[inherit] transition-opacity duration-300 data-behind:opacity-0 data-expanded:opacity-100">
        <div
          ref={measure}
          className={cn(
            "flex gap-3 pr-4",
            icon === null ? "pl-4" : "pl-3",
            detailed
              ? "w-[min(340px,calc(100vw-2rem))] pt-0.5"
              : "w-max max-w-[min(32rem,calc(100vw-2rem))]",
          )}
        >
          {icon === null ? null : (
            <span className="flex h-9 w-4 shrink-0 items-center justify-center">{icon}</span>
          )}
          <div className="min-w-0 flex-1">
            <ToastPrimitive.Title className={cn("py-2", detailed && "font-bold")} />
            <ToastPrimitive.Description className="text-muted-foreground -mt-1.5 pb-2.25 text-pretty" />
          </div>
        </div>
      </ToastPrimitive.Content>
    </ToastPrimitive.Root>
  );
};

const ToastList = () => {
  const { toasts } = ToastPrimitive.useToastManager();
  const [widths, setWidths] = useState<Partial<Record<string, number>>>({});
  const front = toasts.find((toastObject) => toastObject.transitionStatus !== "ending");

  const onWidth = useCallback((id: string, width: number) => {
    setWidths((current) => (current[id] === width ? current : { ...current, [id]: width }));
  }, []);

  return toasts.map((toastObject) => (
    <ToastItem
      key={toastObject.id}
      frontWidth={front && widths[front.id]}
      toast={toastObject}
      width={widths[toastObject.id]}
      onWidth={onWidth}
    />
  ));
};

/**
 * Toasts at the top of the screen: a pill for a title, a card once there is a description. They
 * stack behind the newest, spread on hover or focus, and go on a swipe or Escape.
 */
const Toaster = ({ ...props }: ComponentProps<typeof ToastPrimitive.Provider>) => (
  <ToastPrimitive.Provider toastManager={manager} limit={MAX_VISIBLE} {...props}>
    <ToastPrimitive.Portal>
      <ToastPrimitive.Viewport
        data-slot="toaster"
        className="pointer-events-none fixed inset-x-4 top-4 z-100 outline-none"
      >
        <ToastList />
      </ToastPrimitive.Viewport>
    </ToastPrimitive.Portal>
  </ToastPrimitive.Provider>
);

export { Toaster, toast };
