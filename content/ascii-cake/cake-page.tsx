import type { Ref } from "react";
import { cva } from "class-variance-authority";
import { PAGE_ROWS, WICK_ROW } from "./cake-art";

const LINES = Array.from({ length: PAGE_ROWS }, (_, index) => `line-${index}`);
const LIVE_LINES = LINES.slice(0, WICK_ROW + 1);

const layer = cva("absolute inset-x-0 m-0 font-[inherit] leading-[1.1] whitespace-pre", {
  variants: {
    page: { current: "top-(--page)", last: "top-0" },
  },
});

interface CakePageProps {
  flame: string;
  flamesRef: Ref<HTMLPreElement>;
  inkRef: Ref<HTMLPreElement>;
  page: "current" | "last";
}

export const CakePage = ({ flame, flamesRef, inkRef, page }: CakePageProps) => (
  <div aria-hidden data-slot="ascii-cake-page">
    <pre ref={inkRef} className={layer({ page })}>
      {LINES.map((line) => (
        <div key={line} className="h-[1.1em]" />
      ))}
    </pre>
    <pre ref={flamesRef} className={layer({ page })} style={{ color: flame }}>
      {LIVE_LINES.map((line) => (
        <div key={line} className="h-[1.1em]" />
      ))}
    </pre>
  </div>
);
