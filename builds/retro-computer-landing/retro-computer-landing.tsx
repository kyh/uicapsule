"use client";

import { useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { FigComputer } from "./fig-computer";
import type { FigComputerActions, FigComputerProps } from "./fig-computer";

const page = cva(
  "@container/page grid min-h-svh w-full place-items-center overflow-x-clip bg-(--page) text-[#0f0f0f]",
  {
    defaultVariants: { typeface: "times" },
    variants: {
      typeface: {
        garamond:
          "[--fig-serif:'EB_Garamond','Apple_Garamond',Garamond,serif] [--fig-size:1.1] [--fig-track:-0.035em]",
        times:
          "[--fig-serif:'Times_New_Roman',Times,'Liberation_Serif',serif] [--fig-size:1] [--fig-track:-0.025em]",
      },
    },
  },
);

const FONTS =
  "https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400..600;1,400..600&family=VT323&display=swap";

const defaultSpecs = [
  { label: "Processor", value: "Neural 8-bit" },
  { label: "Memory", value: "512K Synapse" },
  { label: "Storage", value: '5.25" Floppy' },
  { label: "Display", value: '9" Phosphor' },
];

const receipt = (product: string, price: string) =>
  `1 x ${product.replace(/\.$/u, "")}\n    ${price}\n\nShips in 6 to 8 weeks, wrapped in brown paper.\nClear a space on your desk.`;

const pageColor = (background: string) => ({ "--page": background });

interface OwnProps {
  background?: string;
  children?: ReactNode;
  computer?: FigComputerProps;
  eyebrow?: string;
  lead?: string;
  onOrder?: () => void;
  orderedLabel?: string;
  orderLabel?: string;
  price?: string;
  product?: string;
  specs?: { label: string; value: string }[];
}

type RetroComputerLandingProps = Omit<ComponentProps<"main">, keyof OwnProps> &
  OwnProps &
  VariantProps<typeof page>;

export const RetroComputerLanding = ({
  background = "#f4f1e6",
  children,
  className,
  computer,
  eyebrow = "Introducing",
  lead = "Not a figment of your imagination. Fig Mint thinks, drafts your memos, organizes your files, and learns how you work. The future of personal computing is here. And it fits on your desk.",
  onOrder,
  orderedLabel = "It is writing your order",
  orderLabel = "Order Fig Mint",
  price = "$2,495.00",
  product = "Fig Mint.",
  specs = defaultSpecs,
  style,
  typeface,
  ...props
}: RetroComputerLandingProps) => {
  const actions = useRef<FigComputerActions>(null);
  const [ordered, setOrdered] = useState(false);

  const order = () => {
    setOrdered(true);
    actions.current?.draft({ name: "Order.txt", text: receipt(product, price) });
    onOrder?.();
  };

  return (
    <main
      data-slot="retro-computer-landing"
      className={cn(page({ typeface }), className)}
      style={{ ...pageColor(background), ...style }}
      {...props}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <div className="grid w-full max-w-350 grid-cols-1 items-center gap-y-10 px-6 py-12 font-(family-name:--fig-serif) @4xl/page:grid-cols-[1fr_1.2fr] @4xl/page:grid-rows-[1fr_auto_auto_1fr] @4xl/page:gap-y-0 @4xl/page:py-6 @4xl/page:pr-8 @4xl/page:pl-16 @6xl/page:pr-8 @6xl/page:pl-32">
        <div className="flex flex-col items-center text-center @4xl/page:row-start-2 @4xl/page:items-start @4xl/page:pr-8 @4xl/page:text-left">
          <h1 className="text-[calc(clamp(3.5rem,6.2cqw,5rem)*var(--fig-size))] leading-[0.85] font-medium tracking-(--fig-track)">
            <span className="block">{eyebrow}</span>
            <span className="block italic @4xl/page:-ml-1">{product}</span>
          </h1>
          <p className="mt-8 max-w-120 text-[calc(1.5rem*var(--fig-size))] leading-[1.2] tracking-[-0.02em] text-pretty text-[#444]">
            {lead}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Button
              data-slot="fig-order"
              onClick={order}
              className="h-15 cursor-pointer rounded-lg border-2 border-[#0f0f0f] bg-[#0f0f0f] px-8 text-xl text-[#f4f1e6] outline-0 transition-colors duration-200 hover:bg-transparent hover:text-[#0f0f0f] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#2B6CB0] active:translate-y-px"
            >
              {orderLabel}
            </Button>
            <p className="font-mono text-[1.2rem] font-bold" aria-live="polite">
              {ordered ? <span className="sr-only">{`${orderedLabel}. `}</span> : null}
              {price}
            </p>
          </div>
        </div>
        <FigComputer
          actionsRef={actions}
          {...computer}
          className={cn(
            "-mx-4 w-auto @4xl/page:mx-0 @4xl/page:col-start-2 @4xl/page:row-span-4 @4xl/page:row-start-1",
            computer?.className,
          )}
        />
        <dl className="mx-auto grid w-full max-w-100 grid-cols-2 gap-8 text-center @4xl/page:row-start-3 @4xl/page:mx-0 @4xl/page:mt-16 @4xl/page:text-left">
          {specs.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-[0.8rem] font-bold tracking-[0.08em] uppercase">{label}</dt>
              <dd className="mt-2 font-mono">{value}</dd>
            </div>
          ))}
        </dl>
        {children}
      </div>
    </main>
  );
};
