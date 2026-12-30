"use client";

import { useRef } from "react";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { Menu } from "@base-ui/react/menu";
import { CirclePlus } from "lucide-react";
import { cn } from "cn";

import { DemoSection } from "./demo-section";
import { rankAt, REST } from "./dither";
import { HalftoneWave } from "./halftone-wave";
import type { WaveStyle } from "./halftone-wave";
import { CarrierStatus, Dissolve, Throughput, TuningStrip } from "./tuned-parts";
import { useTuner } from "./use-tuner";

export { HalftoneWave } from "./halftone-wave";

export type { WaveStyle } from "./halftone-wave";

export { Dissolve, TuningStrip } from "./tuned-parts";

export const LANDING_COPY = {
  brand: "Quantise©",
  cta: "Deploy instance",
  demo: {
    label: "System Visualization",
    lines: {
      acquiring: "Acquiring",
      idle: ["Initialize", "Demo Mode"],
      locked: ["Signal", "Locked"],
    },
    link: "View full log",
  },
  eyebrow: "Neural Architecture",
  footer: {
    about: "Architecting the invisible layer of the internet. San Francisco — Tokyo — Berlin.",
    columns: [
      { links: ["Analytics", "Synthesis", "Deployment"], title: "Platform" },
      { links: ["About", "Careers", "Legal"], title: "Company" },
    ],
    legal: ["©2024 Quantise Systems Inc.", "All rights reserved"],
    title: "Quantise© Systems",
  },
  headline: { noise: "NOISE", signal: "SIGNAL" },
  links: ["Platform", "Pricing", "Login"],
  logic: {
    label: "Core Logic",
    link: "Read white paper",
    text: "Analyzing and *restructuring the invisible* data streams that power modern infrastructure. We build the *scaffolding* for the next generation of artificial intelligence, creating *predictive models* from static noise.",
  },
  stats: {
    encryption: {
      label: "Encryption",
      text: "Military-grade AES-256 wrapping for all outgoing signal packets.",
    },
    status: {
      label: "01",
      states: { clean: "Locked", dirty: "Drifting", lost: "Carrier lost", rest: "Active" },
      text: "System Status:",
    },
    throughput: {
      after: "of visual data per second with zero latency.",
      before: "Processing",
      label: "Throughput",
      terabytes: 40,
    },
  },
  sub: "Automated entropy reduction for enterprise data lakes. Transform unstructured chaos into linear logic.",
  tuning: "Tuning, from signal to noise",
};

export type LandingCopy = typeof LANDING_COPY;

type Vars = CSSProperties & Record<`--${string}`, string>;

const PILL =
  "inline-flex cursor-pointer items-center justify-center rounded-full border border-(--text) px-[1.8rem] py-[0.8rem] text-[0.85rem] leading-[1.4] uppercase outline-0 outline-offset-4 outline-(--text) transition-colors duration-300 hover:bg-(--text) hover:text-(--page) focus-visible:outline-1";

const CONTAINER = "relative mx-auto w-full max-w-350 px-8 max-md:px-6";

const Label = ({ children, className, ...props }: ComponentProps<"span">) => (
  <span
    className={cn("mb-2 block text-[0.7rem] leading-[1.4] tracking-[0.05em] uppercase", className)}
    {...props}
  >
    {children} <span aria-hidden="true">— —</span>
  </span>
);

const LinkSmall = ({ children, className, ...props }: ComponentProps<"a">) => (
  <a
    className={cn(
      "relative inline-flex items-center gap-1 rounded-xl border border-[#888] px-3 py-1 text-xs leading-[1.4] uppercase outline-0 outline-offset-4 outline-(--text) transition-colors duration-300 before:absolute before:-inset-2.5 hover:border-(--text) focus-visible:outline-1",
      className,
    )}
    href="#top"
    {...props}
  >
    {children}
    <CirclePlus aria-hidden="true" className="size-4.5" strokeWidth={1.25} />
  </a>
);

const SiteHeader = ({ brand, links }: { brand: string; links: readonly string[] }) => (
  <header
    data-slot="site-header"
    className="absolute inset-x-0 top-0 z-20 flex items-center justify-between p-8 max-md:p-6"
  >
    <a
      data-quiet
      className="text-[2rem] leading-[1.4] tracking-[-0.04em] outline-0 outline-offset-4 outline-(--text) focus-visible:outline-1"
      href="#top"
    >
      {brand}
    </a>
    <nav aria-label="Main" className="flex gap-4 max-md:hidden">
      {links.map((link) => (
        <a key={link} data-quiet="box" className={PILL} href="#top">
          {link}
        </a>
      ))}
    </nav>
    <Menu.Root modal={false}>
      <Menu.Trigger data-quiet="box" className={cn(PILL, "px-5 md:hidden")}>
        Menu
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" className="z-50" sideOffset={8}>
          <Menu.Popup className="w-48 origin-(--transform-origin) rounded-3xl border border-white bg-[#111] p-2 font-[Helvetica_Neue,Helvetica,Arial,sans-serif] text-white outline-0 transition-[scale,opacity] duration-200 ease-out data-ending-style:scale-96 data-ending-style:opacity-0 data-starting-style:scale-96 data-starting-style:opacity-0">
            {links.map((link) => (
              <Menu.LinkItem
                key={link}
                closeOnClick
                className="block rounded-2xl px-4 py-3 text-[0.85rem] uppercase outline-0 data-highlighted:bg-white data-highlighted:text-[#111]"
                href="#top"
              >
                {link}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  </header>
);

const SEAL = 20;

const sealPath = Array.from({ length: SEAL * SEAL }, (_, index) => {
  const x = index % SEAL;
  const y = Math.floor(index / SEAL);
  const across = (x + 0.5) / (SEAL / 2) - 1;
  const down = (y + 0.5) / (SEAL / 2) - 1;
  const depth = 1 - across * across - down * down;

  const lit =
    depth > 0
      ? 0.62 * Math.sqrt(depth) -
        across * 0.34 -
        down * 0.42 +
        Math.sin(down * 9 + across * 3) * 0.24
      : -1;

  return lit + rankAt(x, y) / 16 - 0.5 > 0.28
    ? `M${String(x * 3)} ${String(y * 3)}h2.5v2.5h-2.5z`
    : "";
}).join("");

const Seal = () => (
  <svg aria-hidden="true" className="mt-4 size-15 fill-(--ink)" viewBox="0 0 60 60">
    <path d={sealPath} />
  </svg>
);

const marked = (text: string) =>
  text.split("*").map<ReactNode>((part, index) =>
    index % 2 === 1 ? (
      <span key={part} className="text-[#777] transition-colors duration-300 hover:text-(--text)">
        {part}
      </span>
    ) : (
      part
    ),
  );

export interface SignalNoiseLandingProps {
  /** Sweeps from signal to noise and back until someone takes over. */
  autoTune?: boolean;
  background?: string;
  copy?: LandingCopy;
  foreground?: string;
  /** Where the page sits when nobody is tuning it: 0 clean signal, 0.4 the halftone, 1 static. */
  tuning?: number;
  tuneSpeed?: number;
  wave?: WaveStyle;
}

export const SignalNoiseLanding = ({
  autoTune = true,
  background = "#111111",
  copy = LANDING_COPY,
  foreground = "#ffffff",
  tuneSpeed = 1,
  tuning = REST,
  wave,
  className,
  style,
  ...props
}: SignalNoiseLandingProps & Omit<ComponentProps<"div">, keyof SignalNoiseLandingProps>) => {
  const hero = useRef<HTMLElement>(null);

  const { bind, noise, shift, tune } = useTuner({
    autoTune,
    rest: tuning,
    surface: hero,
    tuneSpeed,
  });

  const { demo, footer, headline, logic, stats } = copy;
  const eaten = { cell: 2, end: "noise", noise } as const;

  const theme: Vars = {
    ...style,
    "--ink": wave?.ink ?? "#eeeeee",
    "--line": `color-mix(in srgb, ${foreground} 20%, transparent)`,
    "--page": background,
    "--text": foreground,
  };

  return (
    <div
      data-slot="signal-noise-landing"
      className={cn(
        "relative w-full overflow-x-clip bg-(--page) font-[Helvetica_Neue,Helvetica,Arial,sans-serif] leading-[1.4] text-(--text) antialiased",
        className,
      )}
      {...props}
      id="top"
      data-quiet-page=""
      style={theme}
    >
      <SiteHeader brand={copy.brand} links={copy.links} />
      <main>
        <section
          className="relative flex min-h-[max(100vh,43rem)] cursor-grab touch-pan-y items-center overflow-hidden pt-20 select-none [@media(max-height:860px)]:pb-16 data-tuning:cursor-grabbing"
          {...bind}
          ref={hero}
        >
          <HalftoneWave {...wave} noise={noise} shift={shift} surface={hero} />
          <div className="relative mx-auto max-w-full px-8 max-md:px-6">
            <Label data-quiet className="w-fit">
              {copy.eyebrow}
            </Label>
            <h1 className="mb-8 text-[clamp(4rem,12vw,11rem)] leading-[0.9] font-normal tracking-[-0.02em]">
              <Dissolve
                cell={wave?.cell ?? 6}
                className="w-fit"
                end="noise"
                most={13}
                noise={noise}
                surface={hero}
              >
                {headline.signal}
              </Dissolve>{" "}
              <Dissolve
                cell={wave?.cell ?? 6}
                className="w-fit"
                end="signal"
                most={13}
                noise={noise}
                surface={hero}
              >
                {headline.noise}
              </Dissolve>
            </h1>
            <p className="mb-12 max-w-150 text-2xl leading-[1.4] font-light text-[#ccc] max-md:text-xl">
              <span data-quiet>{copy.sub}</span>
            </p>
            <LinkSmall data-quiet="box">{copy.cta}</LinkSmall>
          </div>
          <div className="absolute inset-x-6 bottom-6 flex justify-center">
            <TuningStrip data-quiet="box" label={copy.tuning} noise={noise} onTune={tune} />
          </div>
        </section>

        <section className="border-t border-(--line) py-16">
          <div
            className={cn(
              CONTAINER,
              "flex items-end justify-between gap-8 max-md:flex-col max-md:items-start",
            )}
          >
            <div className="flex-1">
              <Label className="mb-6">{stats.throughput.label}</Label>
              <p className="text-xl leading-[1.3] text-[#ddd]">
                <Dissolve {...eaten}>
                  {stats.throughput.before}{" "}
                  <Throughput noise={noise} terabytes={stats.throughput.terabytes} />{" "}
                  {stats.throughput.after}
                </Dissolve>
              </p>
            </div>
            <div className="flex-1">
              <Label className="mb-6">{stats.encryption.label}</Label>
              <p className="text-xl leading-[1.3] text-[#ddd]">
                <Dissolve {...eaten}>{stats.encryption.text}</Dissolve>
              </p>
            </div>
            <div className="flex-1 text-right max-md:text-left">
              <Label className="mb-6">{stats.status.label}</Label>
              <p className="text-xl leading-[1.3] text-[#ddd]">
                {stats.status.text} <CarrierStatus noise={noise} states={stats.status.states} />
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-(--line) py-32 max-md:py-20">
          <div className={cn(CONTAINER, "grid gap-8 md:grid-cols-12")}>
            <div className="md:col-span-3">
              <Label>{logic.label}</Label>
              <Seal />
            </div>
            <div className="md:col-span-8 md:col-start-5">
              <h2 className="text-[2.5rem] leading-[1.2] font-normal max-md:text-2xl">
                {marked(logic.text)}
              </h2>
              <LinkSmall className="mt-16">{logic.link}</LinkSmall>
            </div>
          </div>
        </section>

        <DemoSection lines={demo.lines} wave={wave}>
          <Label data-quiet className="absolute bottom-8 left-8 max-md:left-6">
            {demo.label}
          </Label>
          <LinkSmall
            data-quiet="box"
            className="absolute right-8 bottom-8 max-md:right-6 max-md:bottom-16"
          >
            {demo.link}
          </LinkSmall>
        </DemoSection>
      </main>

      <footer className="py-24 text-[0.8rem] max-md:py-16">
        <div className={CONTAINER}>
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-6">
              <h2 className="mb-4 text-[0.936rem] font-normal tracking-[-0.02em]">
                {footer.title}
              </h2>
              <p className="max-w-75 text-[#858585]">{footer.about}</p>
            </div>
            {footer.columns.map(({ links, title }) => (
              <nav key={title} aria-label={title} className="flex flex-col gap-2 md:col-span-3">
                <h3 className="mb-4 text-[0.7rem] text-[#888] uppercase">{title}</h3>
                {links.map((link) => (
                  <a
                    key={link}
                    className="w-fit outline-0 outline-offset-4 outline-(--text) transition-opacity duration-200 hover:opacity-60 focus-visible:outline-1"
                    href="#top"
                  >
                    {link}
                  </a>
                ))}
              </nav>
            ))}
          </div>
          <div className="mt-16 flex justify-between gap-4 border-t border-(--line) pt-4 text-[0.7rem] text-[#808080] uppercase">
            {footer.legal.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
};
