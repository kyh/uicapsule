"use client";

import type { ComponentProps, ReactNode } from "react";
import { Button } from "@base-ui/react/button";
import {
  AppWindow,
  ArrowLeftRight,
  ChartLine,
  Squircle,
  StickyNote,
  Sun,
  TextAlignStart,
  WandSparkles,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "cn";

export interface IterationSuggestion {
  icon?: ReactNode;
  label: string;
  prompt: string;
}

export const SUGGESTIONS: IterationSuggestion[] = [
  { icon: <WandSparkles />, label: "Surprise me", prompt: "Surprise me." },
  {
    icon: <TextAlignStart />,
    label: "Personal blog",
    prompt: "Turn it into a personal blog with the newest post on top.",
  },
  {
    icon: <StickyNote />,
    label: "Note taking app",
    prompt: "Make it a note taking app with room to write.",
  },
  {
    icon: <AppWindow />,
    label: "A brutalist landing page",
    prompt: "Make it a brutalist landing page. Remove the rounded corners and use stark borders.",
  },
  {
    icon: <ChartLine />,
    label: "Fill in some charts",
    prompt: "Populate the empty widgets with some actual data charts.",
  },
  { icon: <Sun />, label: "Try it in light", prompt: "Let me see the same thing in light mode." },
  {
    icon: <ArrowLeftRight />,
    label: "Flip the layout",
    prompt: "Flip the layout so the heavy column sits on the other side.",
  },
  { icon: <Squircle />, label: "Round the corners", prompt: "Round the corners off a lot more." },
];

interface IterationSuggestionsProps {
  /** Hides the chips while a reply is running. */
  hidden?: boolean;
  onPick: (prompt: string, viaKeyboard: boolean) => void;
  suggestions: IterationSuggestion[];
}

export const IterationSuggestions = ({
  className,
  hidden = false,
  onPick,
  suggestions,
  ...props
}: IterationSuggestionsProps & Omit<ComponentProps<"div">, keyof IterationSuggestionsProps>) => (
  <div
    data-slot="iteration-suggestions"
    className={cn(
      "-mx-4 mb-2 flex h-9 items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] @lg:pointer-events-none @lg:absolute @lg:right-5 @lg:bottom-full @lg:mx-0 @lg:mb-3 @lg:h-auto @lg:flex-col @lg:items-end @lg:overflow-visible @lg:px-0",
      className,
    )}
    {...props}
  >
    <AnimatePresence>
      {!hidden &&
        suggestions.map(({ icon, label, prompt }, index) => (
          <Button
            key={label}
            onClick={({ detail }) => {
              onPick(prompt, detail === 0);
            }}
            render={
              <motion.button
                initial={{ opacity: 0, scale: 0.94, y: 10 }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  transition: {
                    bounce: 0.3,
                    delay: 0.05 * (suggestions.length - index),
                    type: "spring",
                    visualDuration: 0.35,
                  },
                  y: 0,
                }}
                exit={{
                  opacity: 0,
                  scale: 0.96,
                  transition: { delay: 0.025 * index, duration: 0.14 },
                  y: 6,
                }}
              />
            }
            className="pointer-events-auto flex h-[31px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/80 px-3 text-[11px] text-zinc-400 shadow-sm outline-0 backdrop-blur transition-colors hover:bg-zinc-800 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-zinc-300 [&_svg]:size-3 [&_svg]:text-zinc-500"
          >
            {icon}
            {label}
          </Button>
        ))}
    </AnimatePresence>
  </div>
);
