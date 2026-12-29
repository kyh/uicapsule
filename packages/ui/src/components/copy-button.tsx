"use client";

import type { ComponentProps } from "react";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";

import { cn } from "cn";

import { Button } from "./button.tsx";

interface CopyOptions {
  value: string | undefined;
  onCopy?: () => void;
  onError?: (error: Error) => void;
  timeout?: number;
}

/** Copies `value` on `copy()`; `isCopied` stays true for `timeout` ms after a copy. */
export const useCopyToClipboard = ({ value, onCopy, onError, timeout = 1500 }: CopyOptions) => {
  const [isCopied, setIsCopied] = useState(false);
  const resetTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetTimeout.current !== null) {
        clearTimeout(resetTimeout.current);
      }
    },
    [],
  );

  const copy = async () => {
    if (!("clipboard" in navigator) || value === undefined) {
      return;
    }

    try {
      await navigator.clipboard.writeText(value);
      setIsCopied(true);
      onCopy?.();

      if (resetTimeout.current !== null) {
        clearTimeout(resetTimeout.current);
      }

      resetTimeout.current = setTimeout(() => {
        setIsCopied(false);
      }, timeout);
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  };

  return { copy, isCopied };
};

/** The copy glyph, which blurs into a check while `copied`. */
export const CopyStateIcon = ({
  copied,
  size = "default",
  className,
}: {
  copied: boolean;
  size?: "sm" | "default";
  className?: string;
}) => (
  <span
    className={cn(
      "text-muted-foreground relative inline-block",
      size === "sm" ? "size-3" : "size-3.5",
      className,
    )}
  >
    <CopyIcon
      size={14}
      className={cn(
        "absolute inset-0 transition-[scale,opacity,filter] duration-300 ease-out-quint",
        size === "sm" && "size-3",
        copied ? "scale-25 opacity-0 blur-xs" : "blur-0 scale-100 opacity-100",
      )}
    />
    <CheckIcon
      size={14}
      className={cn(
        "absolute inset-0 transition-[scale,opacity,filter] duration-300 ease-out-quint",
        size === "sm" && "size-3",
        copied ? "blur-0 scale-100 opacity-100" : "scale-25 opacity-0 blur-xs",
      )}
    />
  </span>
);

export type CopyButtonProps = Omit<ComponentProps<typeof Button>, "value"> &
  CopyOptions & { label?: string };

export const CopyButton = ({
  value,
  label = "Copy",
  onCopy,
  onError,
  timeout,
  children,
  className,
  ...props
}: CopyButtonProps) => {
  const { copy, isCopied } = useCopyToClipboard({ onCopy, onError, timeout, value });

  return (
    <Button
      className={cn("shrink-0", className)}
      onClick={() => {
        void copy();
      }}
      size="icon"
      variant="ghost"
      aria-label={isCopied ? "Copied" : label}
      {...props}
    >
      {children ?? <CopyStateIcon copied={isCopied} />}
    </Button>
  );
};
