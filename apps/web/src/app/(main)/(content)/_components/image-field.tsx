import { Popover, PopoverTrigger, PopoverContent, PopoverTitle } from "@repo/ui/components/popover";
import { useRef, useState } from "react";
import { ImageIcon, UploadIcon } from "lucide-react";
import * as z from "zod/mini";
import { ButtonPrimitive } from "@repo/ui/components/button";
import { cn } from "cn";

import { MAX_IMAGE_BYTES } from "#/lib/preview-controls.ts";
import { selectOptions } from "./control-format.ts";
import type { ControlEntry } from "./control-format.ts";
import { PROP_ROW, ROW_LABEL } from "./control-row.ts";

const supported = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"];

type ImageProps = Extract<ControlEntry, { type: "image" }> & { onChange: (url: string) => void };

export const ImageField = ({ control, label, value, onChange }: ImageProps) => {
  const input = useRef<HTMLInputElement>(null);
  const reader = useRef<FileReader | null>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  const choices = selectOptions({
    options: control.options ?? [],
    type: "select",
    default: control.default,
  });

  const selected = choices.find((item) => item.value === value);

  const choose = (url: string) => {
    reader.current?.abort();
    reader.current = null;
    setError("");
    onChange(url);
  };

  const read = (file: File | undefined) => {
    if (!file) {
      return;
    }

    reader.current?.abort();
    reader.current = null;

    if (!supported.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
      setError("Choose a PNG, JPEG, GIF, WebP or AVIF up to 10 MB.");

      return;
    }

    const next = new FileReader();
    reader.current = next;

    const failed = () => {
      if (reader.current === next) {
        setError("This image could not be opened.");
      }
    };

    next.addEventListener("error", failed);
    next.addEventListener("load", () => {
      const url = z.string().parse(next.result);
      const check = new Image();
      check.addEventListener("load", () => {
        if (input.current && reader.current === next) {
          choose(url);
        }
      });
      check.addEventListener("error", failed);
      check.src = url;
    });
    next.readAsDataURL(file);
  };

  return (
    <div
      className={cn("relative", dragging && "bg-foreground/10 ring-inset ring-2 ring-ring")}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => {
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        read(e.dataTransfer.files[0]);
      }}
    >
      <input
        ref={input}
        hidden
        type="file"
        accept={supported.join(",")}
        aria-label={`${label} file`}
        onChange={(e) => {
          read(e.currentTarget.files?.[0]);
          e.currentTarget.value = "";
        }}
      />
      <Popover>
        <PopoverTrigger
          className={cn(PROP_ROW, "w-full cursor-pointer gap-2 pr-1.5 hover:bg-foreground/5")}
          aria-label={label}
        >
          <span className={cn(ROW_LABEL, "mr-auto")}>{label}</span>
          <span className="max-w-[45%] truncate text-xs">
            {selected?.label.split("/").at(-1) ?? (value ? "Custom" : "None")}
          </span>
          <span
            className="grid h-[26px] w-[38px] place-items-center rounded-md bg-foreground/10 bg-cover bg-center ring-1 ring-foreground/10"
            style={{ backgroundImage: value ? `url("${value}")` : undefined }}
          >
            {!value && <ImageIcon className="size-3.5" />}
          </span>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 max-w-[calc(100vw-16px)] gap-3 rounded-xl p-3">
          <div className="flex items-center justify-between">
            <PopoverTitle>{label}</PopoverTitle>
            <ButtonPrimitive
              type="button"
              className="cursor-pointer text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
              disabled={!value}
              onClick={() => {
                choose("");
              }}
            >
              Remove
            </ButtonPrimitive>
          </div>
          <div className="grid grid-cols-3 gap-2 empty:hidden">
            {value && !selected && (
              <span
                className="aspect-4/3 rounded-md bg-cover bg-center ring-2 ring-foreground"
                style={{ backgroundImage: `url("${value}")` }}
              />
            )}
            {choices.map((option) => (
              <ButtonPrimitive
                type="button"
                key={option.value}
                className="aspect-4/3 cursor-pointer rounded-md bg-foreground/10 bg-cover bg-center ring-1 ring-foreground/10 transition-shadow hover:ring-foreground/50 aria-pressed:ring-2 aria-pressed:ring-foreground"
                title={option.label}
                aria-label={option.label}
                aria-pressed={value === option.value}
                style={{ backgroundImage: `url("${option.value}")` }}
                onClick={() => {
                  choose(option.value);
                }}
              />
            ))}
          </div>
          <ButtonPrimitive
            type="button"
            className="flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg bg-muted text-[13px] hover:bg-foreground/10"
            onClick={() => input.current?.click()}
          >
            <UploadIcon className="size-3.5" />
            Upload image
          </ButtonPrimitive>
        </PopoverContent>
      </Popover>
      {error && (
        <p role="alert" className="text-destructive px-2.5 pt-1 text-xs">
          {error}
        </p>
      )}
    </div>
  );
};
