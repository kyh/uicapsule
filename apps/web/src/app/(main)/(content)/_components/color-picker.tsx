import { SegmentedControl } from "@repo/ui/components/segmented-control";
import { useId, useState } from "react";
import type { PointerEvent } from "react";
import { InputPrimitive } from "@repo/ui/components/input";
import { SliderPrimitive as Slider } from "@repo/ui/components/slider";
import { cn } from "cn";
import { fullHex, parseHexInput } from "./control-format.ts";
import { PROP_ROW, ROW_INPUT } from "./control-row.ts";

export const PICKER = "w-[280px] max-w-[calc(100vw-16px)] max-h-(--available-height) overflow-auto";

const byte = (n: number) =>
  Math.round(n * 255)
    .toString(16)
    .padStart(2, "0");

const unit = (n: number) => Math.max(0, Math.min(1, n));

const fromHex = (hex: string) => {
  const channel = (i: number) => Number.parseInt(hex.slice(i, i + 2), 16) / 255;
  const r = channel(1);
  const g = channel(3);
  const b = channel(5);
  const v = Math.max(r, g, b);
  const delta = v - Math.min(r, g, b);
  const other = v === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
  const sector = v === r ? (g - b) / delta : other;

  return {
    h: delta ? (sector * 60 + 360) % 360 : 0,
    s: v ? delta / v : 0,
    v,
    a: hex.length === 9 ? channel(7) : 1,
  };
};

const toHex = ({ h, s, v, a }: ReturnType<typeof fromHex>) => {
  const channel = (offset: number) => {
    const k = (offset + h / 60) % 6;

    return byte(v * (1 - s * unit(Math.min(k, 4 - k))));
  };

  return `#${channel(5)}${channel(3)}${channel(1)}${a === 1 ? "" : byte(a)}`;
};

const formats = [
  { label: "Hex", value: "hex" },
  { label: "OKLCH", value: "oklch" },
  { label: "Display P3", value: "p3" },
];

const formatColor = (hex: string, format: string) => {
  if (format === "hex" || !("OffscreenCanvas" in globalThis)) {
    return hex;
  }

  const context = new OffscreenCanvas(1, 1).getContext("2d");

  if (!context) {
    return hex;
  }

  context.fillStyle =
    format === "p3" ? `color(from ${hex} display-p3 r g b)` : `oklch(from ${hex} l c h)`;

  return context.fillStyle.startsWith("#") ? hex : context.fillStyle;
};

const parseColor = (draft: string, alpha: boolean) => {
  const hex = parseHexInput(draft);

  if (hex !== null) {
    return fullHex(hex);
  }

  if (alpha && /^#[\da-f]{8}$/iu.test(draft)) {
    return draft;
  }

  if (
    !/^(?:oklch\(|color\(display-p3 )[\d.%+ /-]+\)$/iu.test(draft) ||
    !CSS.supports("color", draft) ||
    !("OffscreenCanvas" in globalThis)
  ) {
    return null;
  }

  const context = new OffscreenCanvas(1, 1).getContext("2d");

  if (!context) {
    return null;
  }

  context.fillStyle = draft;
  context.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 255] = context.getImageData(0, 0, 1, 1).data;

  if (!alpha && a < 255) {
    return null;
  }

  return `#${[r, g, b, ...(a < 255 ? [a] : [])].map((n) => byte(n / 255)).join("")}`;
};

interface PickerProps {
  value: string;
  label: string;
  alpha?: boolean;
  onChange: (value: string) => void;
}

export const ColorPicker = ({ label, value, alpha = false, onChange }: PickerProps) => {
  const id = useId();
  const [format, setFormat] = useState("hex");
  const hex = fullHex(value);
  const [last, setLast] = useState(fromHex(hex));
  const color = toHex(last) === hex ? last : fromHex(hex);
  const [draft, setDraft] = useState<string | null>(null);

  const change = (patch: Partial<typeof color>) => {
    const next = { ...color, ...patch };
    setLast(next);
    onChange(toHex(next));
  };

  const plane = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    change({
      s: unit((event.clientX - rect.left) / rect.width),
      v: unit(1 - (event.clientY - rect.top) / rect.height),
    });
  };

  const commit = () => {
    const parsed = parseColor(draft?.trim() ?? "", alpha);

    if (parsed !== null) {
      onChange(fullHex(parsed));
    }

    setDraft(null);
  };

  const track = (
    name: string,
    amount: number,
    max: number,
    background: string,
    thumb: string,
    update: (n: number) => void,
  ) => (
    <Slider.Root
      className={cn(PROP_ROW, "gap-1")}
      min={0}
      max={max}
      value={Math.round(amount)}
      onValueChange={update}
    >
      <Slider.Label className="w-[60px]">{name}</Slider.Label>
      <Slider.Control className="relative flex h-full flex-1 touch-none items-center">
        <Slider.Track className="h-4 w-full rounded-sm" style={{ background }} />
        <Slider.Thumb
          aria-label={`${label} ${name}`}
          className="h-6 w-4 cursor-ew-resize rounded-[5px] border-2 border-white shadow-md has-focus-visible:ring-2 has-focus-visible:ring-ring"
          style={{ backgroundColor: thumb }}
        />
      </Slider.Control>
    </Slider.Root>
  );

  const pure = `hsl(${color.h} 100% 50%)`;
  const solid = hex.slice(0, 7);

  return (
    <>
      <div
        aria-hidden
        className={cn("relative touch-none cursor-crosshair", alpha ? "h-[132px]" : "h-40")}
        style={{
          background: `linear-gradient(transparent,black),linear-gradient(to right,white,transparent),${pure}`,
        }}
        onPointerDown={(event) => {
          if (event.button === 0) {
            event.currentTarget.setPointerCapture(event.pointerId);
            plane(event);
          }
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            plane(event);
          }
        }}
      >
        <span
          className="absolute size-3 -translate-1/2 rounded-full border-2 border-white shadow-md"
          style={{
            backgroundColor: solid,
            left: `clamp(6px,${color.s * 100}%,100% - 6px)`,
            top: `clamp(6px,${(1 - color.v) * 100}%,100% - 6px)`,
          }}
        />
      </div>
      <div className={cn(PROP_ROW, "justify-center px-0 [&_[role=radio]]:px-1")}>
        <span id={id} className="sr-only">
          Color format
        </span>
        <SegmentedControl
          className="-mr-1.5"
          labelId={id}
          options={formats}
          value={format}
          onChange={setFormat}
        />
      </div>
      {track(
        "Hue",
        color.h,
        360,
        "linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)",
        pure,
        (h) => {
          change({ h });
        },
      )}
      {alpha &&
        track(
          "Opacity",
          color.a * 100,
          100,
          `linear-gradient(to right,transparent,${solid}),repeating-conic-gradient(#999 0 25%,#eee 0 50%) 0 0/8px 8px`,
          hex,
          (n) => {
            change({ a: n / 100 });
          },
        )}
      <div className={PROP_ROW}>
        <InputPrimitive
          aria-label={`${label} ${format}`}
          className={cn(ROW_INPUT, "text-left text-xs", format === "hex" && "uppercase")}
          value={draft ?? formatColor(hex, format)}
          maxLength={96}
          onChange={(event) => {
            setDraft(event.currentTarget.value);
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              commit();
            }

            if (event.key === "Escape") {
              event.stopPropagation();
              setDraft(null);
            }
          }}
        />
      </div>
    </>
  );
};
