"use client";

import { Toast } from "@base-ui/react/toast";
import { cn } from "cn";

import { ToastArt } from "./literal-toast";
import type { ToastVariant } from "./literal-toast";

const asVariant = (type: string | undefined) => {
  const variant: ToastVariant = type === "success" || type === "error" ? type : "default";

  return variant;
};

const ROOT = cn(
  "[--gap:0.6rem] [--peek:0.6rem] [--scale:calc(max(0,1-(var(--toast-index)*0.08)))] [--shrink:calc(1-var(--scale))] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))]",
  "absolute right-0 bottom-0 left-0 z-[calc(1000-var(--toast-index))] h-[var(--height)] w-full origin-bottom select-none",
  "rounded-2xl border border-[var(--literal-line,rgb(24_24_27/0.1))] bg-[var(--literal-surface,#fff)] text-[var(--literal-ink,#18181b)] shadow-[0_10px_30px_rgb(0_0_0/0.12),0_1px_2px_rgb(0_0_0/0.06)]",
  "[transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))]",
  "after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
  "data-expanded:h-[var(--toast-height)] data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]",
  "data-limited:opacity-0 data-starting-style:[transform:translateY(150%)] data-ending-style:opacity-0 [&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(150%)]",
  "data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))] data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))] data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
  "[transition:transform_0.5s_cubic-bezier(0.22,1,0.36,1),opacity_0.5s,height_0.15s] motion-reduce:[transition:opacity_0.2s]",
);

const ToastList = () => {
  const { toasts } = Toast.useToastManager();

  return toasts.map((toast) => {
    const variant = asVariant(toast.type);

    return (
      <Toast.Root key={toast.id} toast={toast} data-variant={variant} className={ROOT}>
        <Toast.Content className="flex items-center gap-3 overflow-hidden py-2.5 pr-2.5 pl-2 transition-opacity duration-250 data-behind:opacity-0 data-expanded:opacity-100">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center">
            <ToastArt variant={variant} pops={0} className="size-11" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <Toast.Title className="text-sm font-semibold" />
            <Toast.Description className="truncate text-[13px] text-[var(--literal-muted,#5f5f6a)]" />
          </span>
          <Toast.Close
            aria-label="Dismiss"
            className="grid size-7 shrink-0 place-items-center rounded-lg text-[var(--literal-muted,#5f5f6a)] outline-hidden transition-colors hover:bg-[var(--literal-ink,#18181b)]/[0.07] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-[var(--literal-focus,#71717a)]"
          >
            <svg viewBox="0 0 16 16" aria-hidden className="size-3.5">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeLinecap="round"
              />
            </svg>
          </Toast.Close>
        </Toast.Content>
      </Toast.Root>
    );
  });
};

type LiteralToasterProps = Omit<Toast.Viewport.Props, "className" | "children"> & {
  className?: string;
  container?: HTMLElement | null;
};

const LiteralToaster = ({ className, container, ...props }: LiteralToasterProps) => (
  <Toast.Portal container={container}>
    <Toast.Viewport
      data-slot="literal-toaster"
      className={cn(
        "fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-50 w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 outline-hidden",
        className,
      )}
      {...props}
    >
      <ToastList />
    </Toast.Viewport>
  </Toast.Portal>
);

interface LiteralToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
}

const useLiteralToast = () => {
  const manager = Toast.useToastManager();

  return ({ title, description, variant = "default" }: LiteralToastOptions) =>
    manager.add({ description, title, type: variant });
};

const LiteralToastProvider = Toast.Provider;

export { LiteralToastProvider, LiteralToaster, useLiteralToast };

export type { LiteralToastOptions, LiteralToasterProps };
