import type { ReactNode } from "react";
import { Button } from "@base-ui/react/button";
import { Toggle } from "@base-ui/react/toggle";
import { cva } from "class-variance-authority";
import { cn } from "cn";
import { useBreath } from "./use-breath";

const MIC_LABEL = { asking: "MIC?", blocked: "NO MIC", off: "MIC", on: "BLOW!" };

const key = cva(
  "cursor-pointer rounded-[2px] px-1.5 py-2 text-[11px] whitespace-nowrap outline-0 transition-colors duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current active:bg-black active:text-white",
  {
    defaultVariants: { lit: false },
    variants: {
      lit: {
        false: "text-[#666] hover:text-black",
        true: "bg-black text-white",
      },
    },
  },
);

interface PrinterPanelProps {
  busy: boolean;
  carriage: ReactNode;
  desk: string;
  lift: number;
  microphone: boolean;
  onBreath: (strength: number, seconds: number) => void;
  onFeed: () => void;
  status: string;
  width: number;
}

export const PrinterPanel = ({
  busy,
  carriage,
  desk,
  lift,
  microphone,
  onBreath,
  onFeed,
  status,
  width,
}: PrinterPanelProps) => {
  const breath = useBreath(onBreath);

  return (
    <div
      data-slot="ascii-cake-panel"
      className="absolute inset-x-0 h-12"
      style={{ background: desk, bottom: lift }}
    >
      <div
        className={cn(
          "relative mx-auto h-full border-t border-black text-[#666]",
          lift > 0 && "border-b",
        )}
        style={{ width: `min(100%, ${width}px)` }}
      >
        {carriage}
        <div className="flex h-full items-center justify-between gap-3 px-3 sm:px-6">
          <output className="min-w-0 truncate text-[10px]">
            <span className="@max-lg:sr-only">{"PRINTER STATUS: "}</span>
            {status}
          </output>
          <div className="flex shrink-0 items-center gap-1">
            {microphone && (
              <Toggle
                aria-label="Blow with the microphone"
                data-slot="ascii-cake-mic"
                pressed={breath.state === "on" || breath.state === "asking"}
                onPressedChange={(next) => {
                  void breath.toggle(next);
                }}
                className={key({ lit: breath.state === "on" })}
              >
                [ {MIC_LABEL[breath.state]} ]
              </Toggle>
            )}
            <Button
              aria-label="Print another cake"
              data-slot="ascii-cake-feed"
              disabled={busy}
              focusableWhenDisabled
              onClick={onFeed}
              className={cn(key(), "data-disabled:cursor-default data-disabled:opacity-40")}
            >
              [ FEED ]
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
