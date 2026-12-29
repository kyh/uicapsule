"use client";

import { useMemo } from "react";
import type { ComponentProps } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "cn";

const REEL = Array.from({ length: 12 }, (_, cell) => ({ cell, text: String((cell + 9) % 10) }));

const reelTo = (digit: number) => `${((digit + 1) / REEL.length) * -100}%`;

const DIGIT_WIDTH = 0.65;
const POINT_WIDTH = 0.3;
const SIGN_WIDTH = 0.66;
const FADE = "linear-gradient(to bottom, transparent, #000 9%, #000 91%, transparent)";

interface Glyph {
  id: string;
  text: string;
  rightEm: number;
  width: number;
  digit: number | null;
}

const layoutGlyphs = (parts: readonly Intl.NumberFormatPart[]) => {
  const glyphs: Glyph[] = [];
  let right = 0;
  let place = 0;
  let group = 0;

  const add = (glyph: Omit<Glyph, "rightEm">) => {
    glyphs.push({ ...glyph, rightEm: right });
    right += glyph.width;
  };

  for (const { type, value } of parts.toReversed()) {
    if (type === "integer" || type === "fraction") {
      for (const [index, text] of value.split("").toReversed().entries()) {
        const at = type === "integer" ? place + index : value.length - index;
        add({ digit: Number(text), id: `${type}-${at}`, text, width: DIGIT_WIDTH });
      }

      place += type === "integer" ? value.length : 0;
    } else if (type === "group") {
      group += 1;
      add({ digit: null, id: `group-${group}`, text: value, width: POINT_WIDTH });
    } else {
      add({
        digit: null,
        id: type,
        text: value,
        width: type === "decimal" ? POINT_WIDTH : SIGN_WIDTH * value.length,
      });
    }
  }

  return { glyphs, width: right };
};

export interface RollingPriceProps {
  value: number;
  /** ISO 4217 currency code. */
  currency?: string;
  /** Always show cents, as on a receipt. */
  cents?: boolean;
  /** Overshoot of the digits, from 0 to 1. */
  bounce?: number;
}

export const RollingPrice = ({
  value,
  currency = "USD",
  cents = false,
  bounce = 0.25,
  className,
  style,
  ...props
}: RollingPriceProps & Omit<ComponentProps<"span">, keyof RollingPriceProps | "children">) => {
  const format = useMemo(
    () =>
      new Intl.NumberFormat("en-US", {
        currency,
        minimumFractionDigits: cents || !Number.isInteger(value) ? 2 : 0,
        style: "currency",
      }),
    [cents, currency, value],
  );

  const { glyphs, width } = layoutGlyphs(format.formatToParts(value));

  return (
    <span
      data-slot="membership-card-price"
      className={cn("relative inline-block h-[1.3em] leading-[1.3] tabular-nums", className)}
      {...props}
      style={{ ...style, width: `${width}em` }}
    >
      <span aria-hidden className="invisible inline-block w-0">
        0
      </span>
      <span className="sr-only">{format.format(value)}</span>
      <AnimatePresence initial={false}>
        {glyphs.map(({ id, text, rightEm, width: glyphWidth, digit }, index) => {
          const transition = {
            bounce,
            delay: index * 0.035,
            type: "spring",
            visualDuration: 0.42,
          } as const;

          return (
            <motion.span
              key={id}
              aria-hidden
              className="absolute top-0 right-0 block h-full overflow-hidden text-center"
              style={{
                maskImage: digit === null ? undefined : FADE,
                width: `${glyphWidth}em`,
              }}
              initial={{ opacity: 0, x: `${-rightEm}em` }}
              animate={{ opacity: 1, x: `${-rightEm}em` }}
              exit={{ opacity: 0, transition: { duration: 0.16 } }}
              transition={{ ...transition, opacity: { duration: 0.2 } }}
            >
              {digit === null ? (
                text
              ) : (
                <motion.span
                  className="block"
                  initial={{ y: reelTo(0) }}
                  animate={{ y: reelTo(digit) }}
                  exit={{ y: reelTo(0) }}
                  transition={transition}
                >
                  {REEL.map((stop) => (
                    <span key={stop.cell} className="block h-[1.3em]">
                      {stop.text}
                    </span>
                  ))}
                </motion.span>
              )}
            </motion.span>
          );
        })}
      </AnimatePresence>
    </span>
  );
};
