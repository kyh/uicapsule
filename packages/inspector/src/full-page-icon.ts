import { createLucideIcon } from "lucide-react";

/**
 * Full page, drawn to pair with Lucide's Fullscreen (Visible area): the same viewport corners, with
 * the page running past them top and bottom, where Visible area's box sits inside. Lucide has no
 * glyph for "everything, scrolled", so this one follows its 24px grid and round joins.
 */
export const FullPage = createLucideIcon({
  name: "full-page",
  node: [
    ["path", { d: "M3 9V8a2 2 0 0 1 2-2h1", key: "tl" }],
    ["path", { d: "M18 6h1a2 2 0 0 1 2 2v1", key: "tr" }],
    ["path", { d: "M21 15v1a2 2 0 0 1-2 2h-1", key: "br" }],
    ["path", { d: "M6 18H5a2 2 0 0 1-2-2v-1", key: "bl" }],
    ["rect", { height: "20", key: "page", rx: "1", width: "8", x: "8", y: "2" }],
  ],
});
