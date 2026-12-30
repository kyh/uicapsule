"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentProps, KeyboardEvent } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { Menu, X } from "lucide-react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { cn } from "cn";

import type { DialSection } from "./dial-sections";
import type { DialSpring } from "./use-dial";

import { placeSlots } from "./dial-geometry";
import { DialKnob } from "./dial-knob";
import { DISH_EM, layoutDial, naturalWidth, rowCenter } from "./dial-layout";
import { DialBeam, DialRim } from "./dial-rim";
import { DEFAULT_SECTIONS } from "./dial-sections";
import { DialTrace } from "./dial-trace";
import { SectionPanels } from "./section-panel";
import { useDial } from "./use-dial";
import { useDialMenu } from "./use-dial-menu";
import { useDialTour } from "./use-dial-tour";

export { DEFAULT_SECTIONS, type DialEntry, type DialSection } from "./dial-sections";

const DEFAULT_SPRING: DialSpring = { damping: 17, stiffness: 340 };
const SHIFT = { damping: 28, stiffness: 230, type: "spring" } as const;

const faceOf = (
  aimed: DialSection | undefined,
  opened: DialSection | undefined,
  named: boolean,
) => {
  if (aimed && aimed.id !== opened?.id) {
    return {
      action: `Open ${aimed.label}`,
      glyph: aimed.icon,
      key: aimed.id,
      label: named ? aimed.label : "",
    };
  }

  return opened
    ? { action: `Close ${opened.label}`, glyph: X, key: "close", label: "" }
    : { action: "Open menu", glyph: Menu, key: "rest", label: "" };
};

const beamStrength = (aimed: boolean, held: boolean, opened: boolean) => {
  if (aimed) {
    return held ? 1 : 0.55;
  }

  return opened ? 0.45 : 0;
};

export interface RadialDialMenuProps {
  /** Glow of the open entry's dot. */
  accentColor?: string;
  /** Plays the dial by itself until it is touched, and again five seconds after. */
  autoPlay?: boolean;
  /** Section open at mount when uncontrolled. */
  defaultValue?: string | null;
  dishColor?: string;
  knobColor?: string;
  /** How far the knob leans toward what it points at. 0 keeps it upright. */
  lean?: number;
  /** Colour of the beam, the lit icon and the line to the panel. */
  lightColor?: string;
  onEntryChange?: (section: string, entry: string) => void;
  onValueChange?: (section: string | null) => void;
  sections?: readonly DialSection[];
  /** Names the section under the knob's icon while it is aimed. */
  showLabel?: boolean;
  /** Dish diameter in pixels; it shrinks to fit a narrower parent. */
  size?: number;
  spring?: DialSpring;
  /** Open section, or null when closed. */
  value?: string | null;
}

export const RadialDialMenu = ({
  accentColor = "#60a5fa",
  autoPlay = false,
  defaultValue,
  dishColor = "#131316",
  knobColor = "#e2e2e2",
  lean = 1,
  lightColor = "#ffffff",
  onEntryChange,
  onValueChange,
  sections = DEFAULT_SECTIONS,
  showLabel = true,
  size = 540,
  spring = DEFAULT_SPRING,
  value,
  className,
  style,
  ...props
}: RadialDialMenuProps & Omit<ComponentProps<"div">, keyof RadialDialMenuProps>) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLButtonElement>(null);
  const still = useReducedMotion() === true;
  const [width, setWidth] = useState(naturalWidth(size));
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const menu = useDialMenu({ defaultValue, onEntryChange, onValueChange, sections, value });
  const { openIndex, openSection } = menu;
  const slots = placeSlots(sections.map((section) => section.angle));
  const layout = layoutDial(size, width, sections);

  useLayoutEffect(() => {
    const root = rootRef.current;

    if (!root) {
      return () => null;
    }

    const observer = new ResizeObserver(() => {
      setWidth(root.clientWidth);
    });

    setWidth(root.clientWidth);
    observer.observe(root);

    return () => {
      observer.disconnect();
    };
  }, []);

  const dialler = useDial({
    committed: openIndex,
    onCommit: (index) => {
      menu.show(sections[index]?.id ?? null);
    },
    onTap: menu.toggle,
    slots,
    spring,
    still,
  });

  const { commands, state } = dialler;

  const wake = useDialTour(autoPlay && !still, {
    ...commands,
    close: () => {
      menu.show(null);
    },
    nextEntry: menu.nextEntry,
    slots,
  });

  const onKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    wake();

    if (event.key !== "Escape" || (menu.open === null && state.aimed === null)) {
      return;
    }

    event.stopPropagation();

    if (state.held) {
      commands.cancel();
    } else {
      if (event.target instanceof Element && event.target.closest("[role=tabpanel]")) {
        knobRef.current?.focus();
      }

      menu.show(null);
    }
  };

  const aimed = state.aimed === null ? undefined : sections[state.aimed];
  const lit = state.aimed ?? openIndex;
  const face = faceOf(aimed, openSection, showLabel);

  return (
    <MotionConfig reducedMotion="user">
      <Tabs.Root
        data-slot="radial-dial-menu"
        {...props}
        ref={rootRef}
        value={menu.open}
        onValueChange={(next: string | null) => {
          menu.show(next);
        }}
        className={cn("relative isolate w-full text-gray-200", className)}
        style={{ ...style, height: layout.height, maxWidth: naturalWidth(size) }}
        onPointerDownCapture={wake}
        onPointerMoveCapture={(event) => {
          if (event.pointerType === "mouse" && Math.hypot(event.movementX, event.movementY) > 0) {
            wake();
          }
        }}
        onKeyDownCapture={onKeyDownCapture}
      >
        <motion.div
          data-slot="radial-dial-menu-dial"
          className="absolute left-1/2"
          initial={false}
          animate={openSection ? { x: layout.openX, y: layout.openY } : { x: 0, y: 0 }}
          transition={SHIFT}
          style={{
            fontSize: layout.dial / DISH_EM,
            height: layout.dial,
            marginLeft: -layout.dial / 2,
            top: layout.dialTop,
            width: layout.dial,
            x,
            y,
          }}
        >
          <div
            aria-hidden
            className="absolute inset-0 rounded-full border border-white/5 shadow-[inset_0_0.4em_2em_rgb(0_0_0/0.8),0_2em_4em_rgb(0_0_0/0.4)]"
            style={{ backgroundColor: dishColor }}
          />
          <DialBeam
            color={lightColor}
            heading={dialler.motion.heading}
            lit={lit}
            slots={slots}
            strength={beamStrength(aimed !== undefined, state.held, openSection !== undefined)}
          />
          <DialRim
            color={lightColor}
            lit={lit}
            onHint={(index) => {
              commands.hint(index);
            }}
            onReselect={() => {
              menu.show(null);
            }}
            open={menu.open}
            sections={sections}
            slots={slots}
          />
          <DialKnob
            accessibleLabel={face.action}
            color={knobColor}
            expanded={openSection !== undefined}
            glyph={face.glyph}
            glyphKey={face.key}
            handlers={dialler.knobHandlers}
            knobRef={knobRef}
            label={face.label}
            lean={lean}
            leanX={dialler.motion.leanX}
            leanY={dialler.motion.leanY}
            pressed={state.held}
            turn={dialler.motion.turn}
          />
        </motion.div>
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible"
        >
          <AnimatePresence>
            {openSection ? (
              <DialTrace
                key={openSection.id}
                color={lightColor}
                from={slots[openIndex]?.angle}
                layout={layout}
                row={rowCenter(layout, openSection.entries.length, menu.entryIndex(openSection))}
                still={still}
                x={x}
                y={y}
              />
            ) : null}
          </AnimatePresence>
        </svg>
        <SectionPanels
          accentColor={accentColor}
          entryOf={menu.entryOf}
          layout={layout}
          onPick={(section, entry) => {
            menu.pick(section, entry);
          }}
          sections={sections}
        />
        <output className="sr-only">{state.mode === "turn" ? aimed?.label : null}</output>
      </Tabs.Root>
    </MotionConfig>
  );
};
