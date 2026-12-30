"use client";

import { Drawer } from "@base-ui/react/drawer";
import { Menu } from "@base-ui/react/menu";
import { cn } from "cn";
import { motion, useReducedMotion } from "motion/react";
import type { ComponentProps, MouseEvent, ReactNode } from "react";

import { Grain, OBJECT, Shadow, useControllable, usePress, useSvgIds } from "./literal-core";

type MenuVariant = "hamburger" | "kebab" | "meatballs";

const SPRING = { damping: 16, stiffness: 360, type: "spring" } as const;

const SESAME = [
  [44, 34, -20],
  [58, 29, 10],
  [72, 33, 25],
  [37, 44, -10],
  [52, 41, 0],
  [66, 41, 15],
  [82, 43, 30],
] as const;

const LETTUCE =
  "M15 55Q15 50 21 50H99Q105 50 105 55Q101 61 95 58Q89 62 83 58Q77 62 71 58Q65 62 59 58Q53 62 47 58Q41 62 35 58Q29 62 23 58Q16 61 15 55Z";

interface Layer {
  readonly dy: number;
  readonly node: ReactNode;
  readonly turn?: number;
}

const Spread = ({ layers, open, axis }: { layers: Layer[]; open: boolean; axis: "x" | "y" }) => {
  const reduce = useReducedMotion() === true;

  return layers.map((layer, i) => (
    <motion.g
      key={layer.dy}
      initial={false}
      animate={open ? { [axis]: layer.dy, rotate: layer.turn ?? 0 } : { [axis]: 0, rotate: 0 }}
      transition={reduce ? { duration: 0 } : { ...SPRING, delay: open ? i * 0.03 : 0 }}
    >
      {layer.node}
    </motion.g>
  ));
};

const Hamburger = ({ open }: { open: boolean }) => {
  const id = useSvgIds();

  return (
    <>
      <defs>
        <linearGradient id={id("bun")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4BE70" />
          <stop offset="1" stopColor="#DE9A49" />
        </linearGradient>
        <linearGradient id={id("patty")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6E412C" />
          <stop offset="1" stopColor="#4A2A1C" />
        </linearGradient>
        <clipPath id={id("patty-clip")}>
          <rect x={14} y={63} width={92} height={16} rx={8} />
        </clipPath>
      </defs>
      <Spread
        axis="y"
        open={open}
        layers={[
          {
            dy: 0,
            node: (
              <>
                <rect x={20} y={78} width={80} height={21} rx={9} fill="#C98436" />
                <rect x={20} y={75} width={80} height={20} rx={9} fill={`url(#${id("bun")})`} />
              </>
            ),
          },
          {
            dy: -6,
            node: (
              <>
                <rect x={14} y={63} width={92} height={16} rx={8} fill={`url(#${id("patty")})`} />
                <Grain
                  id={id("patty-grain")}
                  clipPath={`url(#${id("patty-clip")})`}
                  color="#2A160E"
                  opacity={0.6}
                />
              </>
            ),
          },
          {
            dy: -12,
            node: (
              <>
                <rect x={19} y={59} width={82} height={5} rx={2} fill="#F9D25A" />
                <path d="M64 61H84L74 71Z" fill="#F7C843" strokeLinejoin="round" />
              </>
            ),
          },
          { dy: -19, node: <path d={LETTUCE} fill="#78C85A" /> },
          {
            dy: -29,
            node: (
              <>
                <path d="M19 53Q19 22 60 22Q101 22 101 53Z" fill={`url(#${id("bun")})`} />
                <path
                  d="M30 34Q40 26 54 25"
                  fill="none"
                  stroke="#fff"
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  opacity={0.4}
                />
                {SESAME.map(([cx, cy, rotate]) => (
                  <ellipse
                    key={`${cx}-${cy}`}
                    cx={cx}
                    cy={cy}
                    rx={3}
                    ry={1.7}
                    fill="#FCEBC0"
                    transform={`rotate(${rotate} ${cx} ${cy})`}
                  />
                ))}
              </>
            ),
          },
        ]}
      />
    </>
  );
};

const Chunk = ({ y, fill }: { y: number; fill: string }) => (
  <>
    <rect x={42} y={y} width={36} height={22} rx={8} fill={fill} />
    <path
      d={`M48 ${y + 10}L62 ${y + 3}M53 ${y + 19}L72 ${y + 9}`}
      stroke="#4A2617"
      strokeWidth={2.8}
      strokeLinecap="round"
      opacity={0.75}
    />
    <rect x={46} y={y + 2.5} width={12} height={2.4} rx={1.2} fill="#fff" opacity={0.25} />
  </>
);

const Kebab = ({ open }: { open: boolean }) => {
  const id = useSvgIds();
  const meat = `url(#${id("meat")})`;

  return (
    <>
      <defs>
        <linearGradient id={id("meat")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A2603F" />
          <stop offset="1" stopColor="#7A4029" />
        </linearGradient>
      </defs>
      <path d="M58.8 14H61.2V106L60 117L58.8 106Z" fill="#A9B0BB" />
      <circle cx={60} cy={10} r={5} fill="none" stroke="#A9B0BB" strokeWidth={2.6} />
      <Spread
        axis="y"
        open={open}
        layers={[
          { dy: -6, node: <Chunk y={22} fill={meat} />, turn: -16 },
          {
            dy: -3,
            node: <rect x={39} y={46} width={42} height={5} rx={2.5} fill="#6CC152" />,
            turn: 8,
          },
          { dy: 0, node: <Chunk y={53} fill={meat} />, turn: 16 },
          {
            dy: 4.5,
            node: <rect x={39} y={77} width={42} height={5} rx={2.5} fill="#EF5B44" />,
            turn: -8,
          },
          { dy: 9, node: <Chunk y={84} fill={meat} />, turn: -16 },
        ]}
      />
    </>
  );
};

const Meatball = ({ cx, fill }: { cx: number; fill: string }) => (
  <>
    <ellipse cx={cx} cy={77} rx={15} ry={4} fill="#C8301F" />
    <g transform={`translate(${cx} 63) scale(0.86) translate(${-cx} -63)`}>
      <circle cx={cx} cy={63} r={16.5} fill={fill} />
      {[
        [-6, 4],
        [5, 7],
        [8, -1],
        [-2, 9],
      ].map(([dx = 0, dy = 0]) => (
        <circle
          key={`${dx}-${dy}`}
          cx={cx + dx}
          cy={63 + dy}
          r={1.4}
          fill="#4E2717"
          opacity={0.6}
        />
      ))}
      <path
        d={`M${cx - 13} 59Q${cx - 12} 47 ${cx} 47Q${cx + 12} 47 ${cx + 13} 58Q${cx + 9} 61 ${cx + 7} 58Q${cx + 5} 66 ${cx + 2} 59Q${cx - 2} 62 ${cx - 5} 59Q${cx - 8} 64 ${cx - 9} 59Q${cx - 11} 61 ${cx - 13} 59Z`}
        fill="#D8392A"
      />
      <path
        d={`M${cx - 6} 51Q${cx - 2} 49 ${cx + 2} 50`}
        stroke="#fff"
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.5}
      />
    </g>
  </>
);

const Meatballs = ({ open }: { open: boolean }) => {
  const id = useSvgIds();
  const fill = `url(#${id("ball")})`;

  return (
    <>
      <defs>
        <radialGradient id={id("ball")} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#A9694A" />
          <stop offset="1" stopColor="#6C3A25" />
        </radialGradient>
      </defs>
      <ellipse cx={60} cy={82} rx={55} ry={11} fill="#C9C9C3" />
      <ellipse cx={60} cy={79} rx={55} ry={11} fill="#FAFAF8" stroke="#CFCFCA" strokeWidth={1.2} />
      <ellipse cx={60} cy={79} rx={39} ry={7} fill="none" stroke="#DEDED9" strokeWidth={1.2} />
      <Spread
        axis="x"
        open={open}
        layers={[
          { dy: -12, node: <Meatball cx={25} fill={fill} />, turn: -14 },
          { dy: 0, node: <Meatball cx={60} fill={fill} /> },
          { dy: 12, node: <Meatball cx={95} fill={fill} />, turn: 14 },
        ]}
      />
    </>
  );
};

const ART = { hamburger: Hamburger, kebab: Kebab, meatballs: Meatballs };

const SHADOW = {
  hamburger: { cy: 101, rx: 44, ry: 5 },
  kebab: { cy: 109, rx: 18, ry: 4 },
  meatballs: { cy: 88, rx: 54, ry: 5 },
} as const;

const SERIF = "font-[family-name:'Iowan_Old_Style','Palatino_Linotype',Palatino,Georgia,serif]";

const ITEM =
  "flex w-full cursor-default items-center rounded-[3px] px-2.5 py-1.5 text-left text-sm text-[#3A2A1E] outline-hidden select-none data-highlighted:bg-[#3A2A1E]/[0.08] data-[tone=danger]:text-[#B3321F]";

const MENU_CARD = cn(
  SERIF,
  "relative min-w-44 origin-[var(--transform-origin)] rounded-[3px] bg-[#FFFBF0] bg-[radial-gradient(rgb(58_42_30/0.05)_1px,transparent_1px)] [background-size:5px_5px] px-2 pt-2 pb-2.5 text-[#3A2A1E] shadow-[0_14px_34px_rgb(0_0_0/0.2),0_2px_4px_rgb(0_0_0/0.08)] ring-1 ring-[#3A2A1E]/15 outline-hidden",
  "before:pointer-events-none before:absolute before:inset-1 before:rounded-[2px] before:border-[3px] before:border-double before:border-[#3A2A1E]/30 before:content-['']",
  "transition-[scale,opacity,rotate] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:-rotate-2 data-starting-style:opacity-0 motion-reduce:transition-opacity",
);

const WOOD =
  "bg-[#B47B47] bg-[repeating-linear-gradient(91deg,rgb(70_38_14/0.14)_0_1px,transparent_1px_7px,rgb(255_235_200/0.08)_7px_8px,transparent_8px_15px),linear-gradient(90deg,#C38D58,#A86F3D_60%,#B98250)]";

const Knob = () => (
  <span
    aria-hidden
    className="absolute top-1/2 right-[5px] size-5 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#FFF1BF,#E2B54E_45%,#9C7020)] shadow-[0_2px_3px_rgb(0_0_0/0.35)]"
  />
);

interface LiteralMenuItem {
  label: string;
  current?: boolean;
  tone?: "danger";
  onSelect?: () => void;
}

interface MenuOwnProps {
  variant?: MenuVariant;
  items: readonly LiteralMenuItem[];
  title?: string;
  container?: HTMLElement | null;
  contained?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

type LiteralMenuProps = Omit<ComponentProps<"button">, keyof MenuOwnProps | "children"> &
  MenuOwnProps;

const LiteralMenu = ({
  className,
  variant = "hamburger",
  items,
  title = "Menu",
  container,
  contained = false,
  open,
  defaultOpen = false,
  onOpenChange,
  onClick,
  ...props
}: LiteralMenuProps) => {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange);
  const [scope, press] = usePress();
  const Art = ART[variant];
  const shadowId = useSvgIds()("shadow");

  const trigger = {
    "aria-label": `${title}, ${variant} menu`,
    className: cn(OBJECT, className),
    "data-slot": "literal-menu",
    "data-variant": variant,
    ...props,
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      press();
    },
  };

  const face = (
    <span ref={scope} className="block size-full">
      <svg viewBox="0 0 120 120" aria-hidden className="size-full overflow-visible">
        <Shadow id={shadowId} {...SHADOW[variant]} />
        <Art open={isOpen} />
      </svg>
    </span>
  );

  if (variant === "hamburger") {
    return (
      <Drawer.Root
        open={isOpen}
        onOpenChange={(next) => {
          setOpen(next);
        }}
        swipeDirection="left"
        modal={contained ? "trap-focus" : true}
      >
        <Drawer.Trigger {...trigger}>{face}</Drawer.Trigger>
        <Drawer.Portal container={container}>
          <Drawer.Backdrop
            className={cn(
              contained ? "absolute" : "fixed",
              "inset-0 bg-black/30 opacity-[calc(1-var(--drawer-swipe-progress))] transition-opacity duration-[400ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0",
            )}
          />
          <Drawer.Viewport
            className={cn(
              contained ? "absolute" : "fixed",
              "inset-0 flex items-stretch justify-start",
            )}
          >
            <Drawer.Popup
              data-slot="literal-menu-sidebar"
              className={cn(
                WOOD,
                "relative flex h-full w-[min(16.5rem,80%)] flex-col rounded-r-md py-2.5 pr-7 pl-2.5 shadow-[10px_0_30px_rgb(0_0_0/0.28),inset_-1px_0_0_rgb(255_255_255/0.18),inset_0_1px_0_rgb(255_255_255/0.2)] outline-hidden [transform:translateX(var(--drawer-swipe-movement-x))] transition-transform duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:[transform:translateX(-100%)] data-starting-style:[transform:translateX(-100%)] data-swiping:select-none motion-reduce:duration-0",
              )}
            >
              <Knob />
              <Drawer.Content
                className={cn(
                  SERIF,
                  "flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-[4px] bg-[#F7ECD9] p-2 text-[#3A2A1E] shadow-[inset_0_3px_8px_rgb(60_30_10/0.35),inset_0_0_0_1px_rgb(60_30_10/0.25)]",
                )}
              >
                <div className="flex items-center justify-between pb-2 pl-1">
                  <Drawer.Title className="rounded-[3px] bg-[linear-gradient(#F3D98E,#C9A04A)] px-2.5 py-0.5 font-sans text-[11px] font-semibold tracking-[0.16em] text-[#4A3510] uppercase shadow-[0_1px_2px_rgb(0_0_0/0.3),inset_0_1px_0_rgb(255_255_255/0.5)]">
                    {title}
                  </Drawer.Title>
                  <Drawer.Close
                    aria-label="Close"
                    className="grid size-8 place-items-center rounded-md text-[#3A2A1E]/70 outline-hidden hover:bg-[#3A2A1E]/[0.08] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-[#3A2A1E]"
                  >
                    <svg viewBox="0 0 16 16" aria-hidden className="size-3.5">
                      <path
                        d="M4 4l8 8M12 4l-8 8"
                        stroke="currentColor"
                        strokeWidth={1.6}
                        strokeLinecap="round"
                      />
                    </svg>
                  </Drawer.Close>
                </div>
                {items.map((item) => (
                  <Drawer.Close
                    key={item.label}
                    data-slot="literal-menu-item"
                    data-label={item.label}
                    data-tone={item.tone}
                    data-current={item.current === true ? "" : undefined}
                    aria-current={item.current === true ? "true" : undefined}
                    className={cn(
                      ITEM,
                      "gap-2 py-1.5 text-[15px] before:size-1.5 before:shrink-0 before:rounded-full before:bg-transparent before:content-[''] hover:bg-[#3A2A1E]/[0.07] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-[#3A2A1E] data-[current]:font-semibold data-[current]:before:bg-[#3A2A1E]",
                    )}
                    onClick={() => {
                      item.onSelect?.();
                    }}
                  >
                    {item.label}
                  </Drawer.Close>
                ))}
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <Menu.Root
      open={isOpen}
      onOpenChange={(next) => {
        setOpen(next);
      }}
    >
      <Menu.Trigger {...trigger}>{face}</Menu.Trigger>
      <Menu.Portal container={container}>
        <Menu.Positioner
          positionMethod="fixed"
          side="bottom"
          align="end"
          sideOffset={4}
          className="z-50 outline-hidden"
        >
          <Menu.Popup data-slot="literal-menu-popover" className={MENU_CARD}>
            <Menu.Group className="relative flex flex-col">
              <Menu.GroupLabel className="flex items-center gap-2 px-2.5 pt-1 pb-1.5 text-[11px] tracking-[0.18em] text-[#3A2A1E]/70 uppercase italic before:h-px before:flex-1 before:bg-current/30 before:content-[''] after:h-px after:flex-1 after:bg-current/30 after:content-['']">
                {title}
              </Menu.GroupLabel>
              {items.map((item) => (
                <Menu.Item
                  key={item.label}
                  data-slot="literal-menu-item"
                  data-label={item.label}
                  data-tone={item.tone}
                  className={cn(ITEM, "text-[15px]")}
                  onClick={() => {
                    item.onSelect?.();
                  }}
                >
                  {item.label}
                </Menu.Item>
              ))}
            </Menu.Group>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
};

export { LiteralMenu };

export type { LiteralMenuItem, LiteralMenuProps, MenuVariant };
