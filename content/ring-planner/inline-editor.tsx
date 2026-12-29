import { Input } from "@base-ui/react/input";
import { cn } from "cn";
import { useRef } from "react";

import { focusField } from "./planner-context";

interface InlineEditorProps {
  className?: string;
  label: string;
  onCommit: (text: string, keyboard: boolean) => void;
  placeholder: string;
  text: string;
}

export const InlineEditor = ({
  className,
  label,
  onCommit,
  placeholder,
  text,
}: InlineEditorProps) => {
  const finished = useRef(false);

  const finish = (next: string, keyboard: boolean) => {
    if (!finished.current) {
      finished.current = true;
      onCommit(next.trim(), keyboard);
    }
  };

  return (
    <Input
      ref={focusField}
      aria-label={label}
      className={cn(
        "field-sizing-content block w-full resize-none overflow-hidden rounded-xs bg-transparent outline-0 select-text placeholder:text-(--ink-light) pointer-coarse:text-base",
        className,
      )}
      defaultValue={text}
      placeholder={placeholder}
      render={<textarea rows={1} />}
      onBlur={(event) => {
        finish(event.currentTarget.value, false);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();

        if (event.key === "Enter") {
          event.preventDefault();
          finish(event.currentTarget.value, true);
        } else if (event.key === "Escape") {
          finish(text, true);
        }
      }}
    />
  );
};
