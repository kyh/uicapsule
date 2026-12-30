"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "cn";
import { useEffect, useRef } from "react";

import {
  FPS,
  INK,
  arm,
  art,
  beat,
  burst,
  clamp,
  faceVersion,
  fitSize,
  isCalm,
  leg,
  place,
  ring,
  sfx,
  write,
} from "./hose-core";
import {
  BOX,
  CANVAS,
  hoseVariants,
  useChangedAt,
  useControllable,
  useHoseCanvas,
  useLine,
} from "./hose-react";
import type { HoseSize } from "./hose-react";

interface HoseTabItem {
  value: string;
  label: string;
}

type HoseTabsProps = Omit<
  TabsPrimitive.Root.Props,
  "className" | "value" | "defaultValue" | "onValueChange"
> & {
  className?: string;
  size?: HoseSize;
  items?: readonly HoseTabItem[];
  value?: string;

  defaultValue?: string;
  onValueChange?: (value: string, eventDetails: TabsPrimitive.Root.ChangeEventDetails) => void;
  onLine?: (line: string) => void;
  "aria-label"?: string;
};

const W = 300;
const H = 210;
const RAIL = 160;

const STOCK: readonly HoseTabItem[] = [
  { label: "Home", value: "home" },
  { label: "Profile", value: "profile" },
  { label: "Settings", value: "settings" },
];

const JOKES = new Map([
  ["home", "He lives here, so mind the rug."],
  ["profile", "Mostly his good side."],
  ["settings", "Please don’t touch the big lever."],
]);

const HoseTabs = ({
  className,
  size,
  onLine,
  items: given = STOCK,
  value,
  defaultValue,
  onValueChange,
  children,
  "aria-label": label = "Tabs",
  ...props
}: HoseTabsProps) => {
  const items = given.length >= 2 ? given.slice(0, 4) : STOCK;
  const [sel, setSel] = useControllable(value, defaultValue ?? items[0]?.value ?? "");

  const index = Math.max(
    0,
    items.findIndex((item) => item.value === sel),
  );

  const changed = useChangedAt(index);
  const say = useLine(onLine);
  const type = useRef({ big: new Array<number>(), key: "", small: new Array<number>() });
  const n = items.length;
  const sp = (W - 12) / n;
  const xs = items.map((_, i) => 6 + sp * (i + 0.5));
  const iw = Math.min(100, sp - 6);
  const ih = (iw * 269) / 420;
  const aw = iw + 8;
  const ah = (aw * 329) / 420;

  useEffect(() => {
    const item = items[index];

    say(
      item
        ? `${item.label}. ${JOKES.get(item.label.toLowerCase()) ?? "He stood up for this."}`
        : "",
    );
  }, [index, items, say]);

  const { boxRef, canvasRef } = useHoseCanvas(W, H, (g, t) => {
    const calm = isCalm();
    const k = (t - changed.current.at) * FPS;
    const { prev } = changed.current;
    const bob = calm ? 0 : beat(t, 0.3);
    const key = `${faceVersion()}|${items.map((item) => item.label).join("|")}`;

    if (type.current.key !== key) {
      type.current = {
        big: items.map((item) => fitSize([item.label], aw - 14, 22)),
        key,
        small: items.map((item) => fitSize([item.label], iw - 16, 21)),
      };
    }

    const { big, small } = type.current;
    const x = xs[index] ?? W / 2;
    const up = calm ? 1 : clamp(k / 3);
    const kick = calm ? 0 : Math.sin(t * Math.PI * 2.1);

    leg(
      g,
      x - 13,
      RAIL - 6,
      x - 20 - Math.max(0, kick) * 12,
      RAIL + 34 - Math.max(0, kick) * 8,
      -4,
      {
        dir: -1,
        rot: Math.max(0, kick) * 0.5,
        w: 30,
      },
    );
    leg(
      g,
      x + 13,
      RAIL - 6,
      x + 20 + Math.max(0, -kick) * 12,
      RAIL + 34 - Math.max(0, -kick) * 8,
      4,
      {
        dir: 1,
        rot: Math.max(0, -kick) * 0.5,
        w: 30,
      },
    );

    for (const [i, tx] of xs.entries()) {
      if (i === index) {
        continue;
      }

      const drop = i === prev && !calm ? Math.max(0, ring(k, 8, 1.2, 2.4)) : 0;

      place(g, art("tab-1"), tx, RAIL + 2, iw, { ay: 1, sy: 1 + 0.14 * drop });
      write(g, items[i]?.label ?? "", tx, RAIL - ih * 0.4 - drop * 3, small[i] ?? 18);
    }

    g.fillStyle = "#7d9fae";
    g.strokeStyle = INK;
    g.lineWidth = 2.6;
    g.beginPath();
    g.roundRect(6, RAIL, W - 12, 11, 5.5);
    g.fill();
    g.stroke();

    const pop = calm ? 0 : ring(k - 3, 12);
    const sy = (0.45 + 0.55 * up) * (1 + 0.2 * pop + 0.025 * bob);
    const sx = 1 - 0.1 * pop;
    const top = RAIL + 2 - ah * sy;
    const hy = top + 8 - bob * 5 + (1 - up) * 30;

    arm(g, "fist", x - aw * 0.26 * sx, top + ah * sy * 0.5, Math.max(15, x - aw / 2 - 11), hy, -8, {
      turn: 0.25,
      w: 25,
    });
    arm(
      g,
      "fist",
      x + aw * 0.26 * sx,
      top + ah * sy * 0.5,
      Math.min(W - 15, x + aw / 2 + 11),
      hy,
      8,
      { turn: -0.25, w: 25 },
    );

    place(g, art("tab-0"), x, RAIL + 2, aw, { ay: 1, sx, sy });
    write(g, items[index]?.label ?? "", x, RAIL + 2 - ah * sy * 0.32, big[index] ?? 18);

    if (!calm) {
      burst(g, art("puff"), x, RAIL + 2, (k - 2) / 10, 2, {
        a0: -Math.PI * 0.95,
        a1: -Math.PI * 0.05,
        r0: 40,
        r1: 66,
        seed: index,
        size: 30,
        spin: 0.3,
      });
      burst(g, art("puff"), xs[prev] ?? x, RAIL - 6, k / 8, 1, {
        a0: -1.7,
        a1: -1.4,
        r0: 6,
        r1: 20,
        seed: 2,
        size: 24,
      });
      sfx(g, art("sfx-pop"), clamp(x, 70, 230), 30, 96, Math.floor((k - 3) / 2), 0.5, false, -0.06);
    }
  });

  return (
    <TabsPrimitive.Root
      data-slot="hose-tabs"
      className={cn("flex flex-col items-center gap-4", className)}
      {...props}
      value={items[index]?.value ?? ""}
      onValueChange={(next, details) => {
        const found = items.find((item) => Object.is(item.value, next));

        if (found) {
          setSel(found.value);
          onValueChange?.(found.value, details);
        }
      }}
    >
      <div className={cn(hoseVariants({ size }), "aspect-[300/210]")}>
        <canvas ref={canvasRef} aria-hidden className={CANVAS} />
        <div ref={boxRef} className={cn(BOX, "h-[210px] w-[300px]")}>
          <TabsPrimitive.List
            data-slot="hose-tabs-list"
            aria-label={label}
            activateOnFocus
            className="absolute inset-0 flex px-[6px]"
          >
            {items.map((item) => (
              <TabsPrimitive.Tab
                key={item.value}
                data-slot="hose-tabs-trigger"
                value={item.value}
                className="flex-1 cursor-pointer rounded-[18px] text-[0px] text-transparent outline-none focus-visible:outline-[3px] focus-visible:-outline-offset-[6px] focus-visible:outline-[#251d16] focus-visible:outline-dashed"
              >
                {item.label}
              </TabsPrimitive.Tab>
            ))}
          </TabsPrimitive.List>
        </div>
      </div>
      {children}
    </TabsPrimitive.Root>
  );
};

const HoseTabsPanel = ({
  className,
  ...props
}: Omit<TabsPrimitive.Panel.Props, "className"> & { className?: string }) => (
  <TabsPrimitive.Panel
    data-slot="hose-tabs-panel"
    className={cn("outline-none", className)}
    {...props}
  />
);

export { HoseTabs, HoseTabsPanel };

export type { HoseTabItem };
