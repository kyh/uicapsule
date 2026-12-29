import type { ComponentProps } from "react";
import { cn } from "cn";

const WIDE = 2.6;

const DIGITS = [
  "nnwwn",
  "wnnnw",
  "nwnnw",
  "wwnnn",
  "nnwnw",
  "wnwnn",
  "nwwnn",
  "nnnww",
  "wnnwn",
  "nwnwn",
] as const;

const encode = (value: string) => {
  const digits = value.replaceAll(/\D/gu, "");
  const even = digits.length % 2 === 0 ? digits : `0${digits}`;
  let elements = "nnnn";

  for (let index = 0; index < even.length; index += 2) {
    const bars = DIGITS[Number(even[index])] ?? DIGITS[0];
    const gaps = DIGITS[Number(even[index + 1])] ?? DIGITS[0];

    elements += Array.from(bars, (bar, position) => bar + (gaps[position] ?? "n")).join("");
  }

  return `${elements}wnn`;
};

const layBars = (value: string) => {
  let cursor = 0;

  const bars = Array.from(encode(value), (element, index) => {
    const width = element === "w" ? WIDE : 1;
    const bar = { isInk: index % 2 === 0, width, x: cursor };

    cursor += width;

    return bar;
  });

  return { bars: bars.filter((bar) => bar.isInk), width: cursor };
};

export interface BarcodeProps {
  value: string;
}

export const Barcode = ({
  className,
  value,
  ...props
}: BarcodeProps & Omit<ComponentProps<"svg">, keyof BarcodeProps>) => {
  const { bars, width } = layBars(value);

  return (
    <svg
      aria-hidden
      className={cn("h-10 w-full", className)}
      data-slot="barcode"
      fill="currentColor"
      preserveAspectRatio="none"
      viewBox={`0 0 ${String(width)} 10`}
      {...props}
    >
      {bars.map((bar) => (
        <rect height={10} key={bar.x} width={bar.width} x={bar.x} />
      ))}
    </svg>
  );
};
