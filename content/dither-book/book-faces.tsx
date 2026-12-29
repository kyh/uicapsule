import type { ComponentProps, ReactNode } from "react";
import { motion } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

const SANS = "[font-family:Inter,ui-sans-serif,system-ui,sans-serif]";

const MONO = "[font-family:ui-monospace,SF_Mono,Menlo,Consolas,monospace] uppercase";

const INK = "text-[#111111]";

const GREY = "text-[#555555]";

const LIGHT = "text-[#999999]";

const HAIRLINE = "border-black/10";

const DIVIDER = "010011000110000101110100011101000110100101100011011001010010000001001100";

const BARS = [2, 2, 1, 2, 3, 1, 1, 3, 3, 2, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 2, 1, 2, 2, 3];

export type BookDetail = readonly [label: string, value: string];

export interface BookPage {
  body: readonly string[];
  /** Chapter number, set large. */
  chapter: string;
  /** Page number in the running head. */
  folio: string;
  title: string;
}

export interface BookBack {
  blurb: string;
  details: readonly BookDetail[];
  headline: string;
  price: string;
  tags: readonly [string, string];
}

interface FaceProps extends Omit<ComponentProps<typeof motion.div>, "children"> {
  children?: ReactNode;
  shade?: MotionValue<number>;
}

/** One flat side of the book, with a film over it that darkens as it turns from the light. */
export const BookFace = ({ shade, className, children, ...props }: FaceProps) => (
  <motion.div className={cn("absolute overflow-hidden backface-hidden", className)} {...props}>
    {children}
    {shade && (
      <motion.div
        className="pointer-events-none absolute inset-0 bg-black"
        style={{ opacity: shade }}
      />
    )}
  </motion.div>
);

const Corner = ({ className }: { className: string }) => (
  <span className={cn("absolute size-6 border-[#999999] opacity-40", className)} />
);

export const FrontCover = ({
  author,
  category,
  children,
  coordinates,
  publisher,
  subtitle,
  title,
}: {
  author: string;
  category: string;
  children: ReactNode;
  coordinates: MotionValue<string>;
  publisher: string;
  subtitle: string;
  title: string;
}) => (
  <div className="relative flex size-full flex-col p-24">
    <Corner className="top-12 left-12 border-t border-l" />
    <Corner className="top-12 right-12 border-t border-r" />
    <Corner className="bottom-12 left-12 border-b border-l" />
    <Corner className="right-12 bottom-12 border-r border-b" />
    <div
      className={cn(
        MONO,
        GREY,
        "flex justify-between gap-12 text-[length:--spacing(8)] leading-[1.2] tracking-[0.08em] whitespace-nowrap",
      )}
    >
      <span className="truncate">{author}</span>
      <span className="shrink-0">{category}</span>
    </div>
    <div className="relative mt-24 mb-16 min-h-0 flex-1 overflow-hidden rounded-[2px]">
      {children}
    </div>
    <h2
      className={cn(
        SANS,
        INK,
        "-ml-2 truncate pb-8 text-[length:--spacing(56)] leading-[1.05] font-medium tracking-[-0.04em]",
      )}
    >
      {title}
    </h2>
    <p
      className={cn(
        SANS,
        GREY,
        "line-clamp-2 max-w-220 text-[length:--spacing(13)] leading-[1.35] tracking-[-0.01em]",
      )}
    >
      {subtitle}
    </p>
    <div
      className={cn(
        MONO,
        "mt-24 flex items-end justify-between text-[length:--spacing(8)] leading-none tracking-[0.1em]",
      )}
    >
      <span className={INK}>{publisher}</span>
      <motion.span className={cn(LIGHT, "tabular-nums")}>{coordinates}</motion.span>
    </div>
  </div>
);

export const Spine = ({ author, title }: { author: string; title: string }) => (
  <div className="flex size-full flex-col items-center justify-between py-24 [background-image:repeating-linear-gradient(90deg,transparent_0_1px,rgb(0_0_0/0.015)_1px_2px),repeating-linear-gradient(0deg,transparent_0_1px,rgb(0_0_0/0.015)_1px_2px),linear-gradient(to_right,rgb(0_0_0/0.1)_0%,rgb(255_255_255/0.1)_15%,rgb(255_255_255/0)_80%,rgb(0_0_0/0.05)_100%)]">
    <div className="flex min-h-0 rotate-180 items-center gap-32 [writing-mode:vertical-rl]">
      <span
        className={cn(
          SANS,
          INK,
          "max-h-260 truncate text-[length:--spacing(18)] leading-none font-medium tracking-[0.05em]",
        )}
      >
        {title}
      </span>
      <span
        className={cn(
          MONO,
          GREY,
          "truncate text-[length:--spacing(9)] leading-none tracking-[0.11em]",
        )}
      >
        {author}
      </span>
    </div>
    <span className="size-12 shrink-0 rounded-full bg-[#111111]" />
  </div>
);

export const BackCover = ({ back }: { back: BookBack }) => (
  <div className="flex size-full flex-col p-24">
    <div
      className={cn(
        MONO,
        GREY,
        HAIRLINE,
        "mb-16 flex justify-between border-b pb-8 text-[length:--spacing(8)] leading-[1.2] tracking-[0.05em]",
      )}
    >
      <span>{back.tags[0]}</span>
      <span>{back.tags[1]}</span>
    </div>
    <h3
      className={cn(
        SANS,
        INK,
        "mb-12 text-[length:--spacing(16)] leading-[1.2] font-medium tracking-[-0.02em]",
      )}
    >
      {back.headline}
    </h3>
    <p className={cn(SANS, GREY, "mb-24 text-[length:--spacing(12)] leading-normal")}>
      {back.blurb}
    </p>
    <p
      aria-hidden="true"
      className={cn(
        MONO,
        "overflow-hidden text-[length:--spacing(7)] leading-none tracking-[0.28em] whitespace-nowrap text-black/15",
      )}
    >
      {DIVIDER}
    </p>
    <dl
      className={cn(
        MONO,
        GREY,
        "mt-auto grid grid-cols-2 gap-x-16 text-[length:--spacing(7)] leading-[1.2]",
      )}
    >
      {back.details.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-6 border-b border-black/5 py-5">
          <dt>{label}</dt>
          <dd className="truncate">{value}</dd>
        </div>
      ))}
    </dl>
    <div className="mt-24 flex items-end justify-between">
      <svg
        viewBox="0 0 110 32"
        aria-hidden="true"
        preserveAspectRatio="none"
        className="h-32 w-120 fill-[#111111]"
      >
        {BARS.map((width, index) => (
          <rect
            key={BARS.slice(0, index).join("")}
            x={BARS.slice(0, index).reduce((sum, bar) => sum + bar + 1.95, 0)}
            width={width}
            height="32"
          />
        ))}
      </svg>
      <span className={cn(MONO, INK, "text-[length:--spacing(9)] leading-none")}>{back.price}</span>
    </div>
  </div>
);

export const InsideCover = ({ author, note }: { author: string; note: string }) => (
  <div className="flex size-full flex-col justify-end bg-(--book-ink) p-32 text-(--book-paper) [background-image:radial-gradient(circle,color-mix(in_srgb,var(--book-paper)_34%,transparent)_24%,transparent_27%)] [background-size:--spacing(8)_--spacing(8)]">
    <div className="-m-8 self-start bg-(--book-ink) p-8">
      <p className={cn(MONO, "mb-6 text-[length:--spacing(8)] leading-none tracking-[0.08em]")}>
        {author}
      </p>
      <p
        className={cn(
          SANS,
          "max-w-180 text-[length:--spacing(11)] leading-[1.45] text-pretty opacity-85",
        )}
      >
        {note}
      </p>
    </div>
  </div>
);

export const FirstPage = ({ page, title }: { page: BookPage; title: string }) => (
  <div className="flex size-full flex-col px-36 py-32">
    <div
      className={cn(
        MONO,
        LIGHT,
        "flex justify-between text-[length:--spacing(7.5)] leading-none tracking-[0.08em]",
      )}
    >
      <span className="truncate">{title}</span>
      <span>{page.folio}</span>
    </div>
    <span
      className={cn(
        SANS,
        "mt-72 text-[length:--spacing(44)] leading-none font-medium tracking-[-0.04em] text-(--book-ink)",
      )}
    >
      {page.chapter}
    </span>
    <h3
      className={cn(
        SANS,
        INK,
        "mt-10 mb-24 text-[length:--spacing(20)] leading-[1.15] font-medium tracking-[-0.025em]",
      )}
    >
      {page.title}
    </h3>
    {page.body.map((paragraph, index) => (
      <p
        key={paragraph}
        className={cn(
          SANS,
          "text-[length:--spacing(11.5)] leading-[1.6] text-pretty text-[#333333]",
          index > 0 && "indent-14",
        )}
      >
        {paragraph}
      </p>
    ))}
  </div>
);
