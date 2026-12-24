"use client";

import { Tabs } from "@base-ui/react/tabs";
import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { FinkelmanControl } from "./finkelman-control";
import { FINKELMAN_SETS, repositoryOf } from "./finkelman-sets";
import type { FinkelmanControlSpec, FinkelmanSet } from "./finkelman-sets";
import { RubberHoseUi } from "./rubber-hose/rubber-hose-ui";
import type { RubberHoseUiProps } from "./rubber-hose/rubber-hose-ui";
import { SakugaVfx } from "./sakuga/sakuga-vfx";
import type { SakugaVfxProps } from "./sakuga/sakuga-vfx";

const LIBRARY = "https://ui-sets.vercel.app/";

const STOCK_SAKUGA: SakugaVfxProps = {};
const STOCK_HOSE: RubberHoseUiProps = {};

const TOTAL = FINKELMAN_SETS.reduce((sum, set) => sum + set.count, 0);

const isDark = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

  return r * 0.299 + g * 0.587 + b * 0.114 < 128;
};

const pageColor = (paper: string) => ({ "--loud-page": paper, "--pb-page": paper });

const noop = () => null;

const LINK =
  "underline decoration-current/30 underline-offset-4 transition-colors hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current";

const OutLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a className={LINK} href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);

const CopyInstall = ({ set, name, title }: { set: FinkelmanSet; name: string; title: string }) => {
  const command = `npx shadcn@latest add @uicapsule/finkelman-ui/${set.id}/${name}`;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return noop;
    }

    const timer = setTimeout(() => {
      setCopied(false);
    }, 1600);

    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  const copy = async () => {
    await navigator.clipboard.writeText(command);
    setCopied(true);
  };

  return (
    <button
      type="button"
      title={command}
      aria-label={copied ? "Copied" : `Copy the install command for ${title}`}
      className="relative shrink-0 cursor-pointer text-[13px] leading-5 opacity-60 transition-opacity after:absolute after:-inset-2 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
      onClick={() => {
        void copy();
      }}
    >
      {copied ? "Copied" : "Copy install"}
    </button>
  );
};

const Cell = ({
  set,
  spec,
  sound,
}: {
  set: FinkelmanSet;
  spec: FinkelmanControlSpec;
  sound: boolean;
}) => (
  <section className="flex min-w-0 flex-col border-t border-current/15 pt-3 pb-12">
    <div className="flex items-baseline justify-between gap-4">
      <h3 className="text-[15px] leading-5 font-semibold">{spec.title}</h3>
      <CopyInstall set={set} name={spec.name} title={spec.title} />
    </div>
    <p className="mt-1 max-w-[46ch] text-[13px] leading-[1.45] text-pretty opacity-70">
      {spec.note}
    </p>
    <div className="flex flex-1 items-center pt-6">
      <FinkelmanControl control={`${set.id}/${spec.name}`} sound={sound} />
    </div>
  </section>
);

const SetHeader = ({ set }: { set: FinkelmanSet }) => (
  <header className="mx-auto w-full max-w-[1480px] px-5 pt-14 pb-12 sm:px-8">
    <h2 className="text-[clamp(40px,7vw,88px)] leading-[0.95] font-semibold tracking-[-0.045em]">
      {set.name}
    </h2>
    <p className="mt-6 max-w-[62ch] text-[17px] leading-[1.5] text-pretty">{set.tagline}</p>
    <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[14px] leading-6">
      <span className="opacity-70">{set.made}</span>
      {set.controls.length === 0 ? (
        <span className="opacity-70">Shown as a React port, installs his original</span>
      ) : null}
      <OutLink href={set.url}>His gallery</OutLink>
      <OutLink href={`https://github.com/${repositoryOf(set)}`}>GitHub</OutLink>
    </p>
  </header>
);

const SetBody = ({
  set,
  sound,
  sakuga,
  rubberHose,
}: {
  set: FinkelmanSet;
  sound: boolean;
  sakuga: SakugaVfxProps;
  rubberHose: RubberHoseUiProps;
}) => {
  const install = (name: string, title: string) => (
    <CopyInstall set={set} name={name} title={title} />
  );

  if (set.id === "rubber-hose-ui") {
    return (
      <RubberHoseUi className="flex-1" paper={set.paper} action={install} {...rubberHose}>
        <SetHeader set={set} />
      </RubberHoseUi>
    );
  }

  if (set.id === "sakuga-vfx") {
    return (
      <>
        <SetHeader set={set} />
        <div className="mx-auto w-full max-w-[1480px] px-5 pb-20 sm:px-8">
          <SakugaVfx action={install} {...sakuga} className="max-w-none" />
        </div>
      </>
    );
  }

  return (
    <>
      <SetHeader set={set} />
      <div
        className={cn(
          "mx-auto grid w-full max-w-[1480px] gap-x-8 px-5 pb-24 sm:px-8",
          set.count === 4
            ? "lg:grid-cols-2"
            : "grid-cols-[repeat(auto-fill,minmax(min(100%,400px),1fr))]",
        )}
      >
        {set.controls.map((spec) => (
          <Cell key={spec.name} set={set} spec={spec} sound={sound} />
        ))}
      </div>
    </>
  );
};

interface FinkelmanUiOwnProps {
  /** The set on show first, by its id. */
  defaultSet?: string;
  onSetChange?: (set: string) => void;
  /** Off silences every set that makes sound. */
  sound?: boolean;
  /** Props for the React port of Sakuga VFX. */
  sakuga?: SakugaVfxProps;
  /** Props for the React port of Rubber Hose UI. */
  rubberHose?: RubberHoseUiProps;
}

type FinkelmanUiProps = Omit<ComponentProps<"div">, "children" | keyof FinkelmanUiOwnProps> &
  FinkelmanUiOwnProps;

const FinkelmanUi = ({
  defaultSet = "loud-ui",
  onSetChange,
  sound = true,
  sakuga = STOCK_SAKUGA,
  rubberHose = STOCK_HOSE,
  className,
  style,
  ...props
}: FinkelmanUiProps) => {
  const [open, setOpen] = useState(defaultSet);
  const root = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);

  const set = FINKELMAN_SETS.find((candidate) => candidate.id === open) ?? FINKELMAN_SETS[0];

  useEffect(() => {
    const list = rail.current;
    const tab = list?.querySelector<HTMLElement>(`[data-set-tab="${open}"]`);

    if (list && tab) {
      list.scrollTo({
        behavior: "smooth",
        left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2,
      });
    }
  }, [open]);

  if (!set) {
    return null;
  }

  const dark = isDark(set.paper);

  const show = (next: string) => {
    setOpen(next);
    onSetChange?.(next);
    const top = root.current?.getBoundingClientRect().top ?? 0;

    if (top < 0) {
      root.current?.scrollIntoView();
    }
  };

  return (
    <Tabs.Root
      data-slot="finkelman-ui"
      data-set={set.id}
      className={cn(
        "relative min-h-full w-full overflow-x-clip font-sans antialiased transition-[background-color] duration-300",
        dark ? "text-[#f2f0ea] scheme-dark" : "text-[#17150f] scheme-light",
        className,
      )}
      style={{ background: set.paper, ...style }}
      {...props}
      ref={root}
      value={set.id}
      onValueChange={show}
    >
      <div
        className="sticky top-0 z-[2147483001] border-b border-current/15 transition-[background-color] duration-300"
        style={{ background: set.bar ?? set.paper }}
      >
        <div className="mx-auto flex max-w-[1480px] items-baseline justify-between gap-4 px-5 pt-4 sm:px-8">
          <h1 className="text-[17px] leading-6 font-semibold tracking-[-0.01em]">Finkelman’s UI</h1>
          <p className="text-right text-[14px] leading-6">
            <span className="opacity-70 max-sm:hidden">
              {FINKELMAN_SETS.length} sets, {TOTAL} controls by Justin Finkelman.{" "}
            </span>
            <OutLink href={LIBRARY}>
              <span className="sm:hidden">by Justin Finkelman</span>
              <span className="max-sm:hidden">ui-sets.vercel.app</span>
            </OutLink>
          </p>
        </div>
        <Tabs.List
          ref={rail}
          aria-label="Sets"
          className="relative mx-auto flex max-w-[1480px] [scrollbar-width:none] gap-6 overflow-x-auto px-5 sm:px-8"
        >
          {FINKELMAN_SETS.map((item) => (
            <Tabs.Tab
              key={item.id}
              value={item.id}
              data-set-tab={item.id}
              className="shrink-0 cursor-pointer py-3 text-[14px] leading-5 whitespace-nowrap opacity-60 transition-opacity outline-none select-none hover:opacity-100 focus-visible:underline focus-visible:underline-offset-4 focus-visible:opacity-100 data-active:font-medium data-active:opacity-100"
            >
              {item.name.replace(/ UI$/u, "")}
            </Tabs.Tab>
          ))}
          <Tabs.Indicator className="absolute bottom-0 left-0 h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) bg-current transition-[translate,width] duration-300 ease-out motion-reduce:transition-none" />
        </Tabs.List>
      </div>
      <Tabs.Panel
        key={set.id}
        value={set.id}
        className="flex min-h-dvh flex-col outline-none"
        style={{ ...pageColor(set.paper), background: set.paper }}
      >
        <SetBody set={set} sound={sound} sakuga={sakuga} rubberHose={rubberHose} />
      </Tabs.Panel>
    </Tabs.Root>
  );
};

export { FinkelmanUi };
