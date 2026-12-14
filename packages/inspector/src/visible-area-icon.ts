import { createLucideIcon } from "lucide-react";

/**
 * Visible area: viewport corners over the top of a page that runs on below them, which is what a
 * screen shows of a page that hasn't been scrolled. It pairs with Full page, Lucide's Fullscreen,
 * where the whole box fits inside the corners. Lucide has no glyph for this, so it follows Lucide's
 * 24px grid and round joins.
 */
export const VisibleArea = createLucideIcon({
  name: "visible-area",
  node: [
    ["path", { d: "M3 6V5a2 2 0 0 1 2-2h1", key: "tl" }],
    ["path", { d: "M18 3h1a2 2 0 0 1 2 2v1", key: "tr" }],
    ["path", { d: "M21 12v1a2 2 0 0 1-2 2h-1", key: "br" }],
    ["path", { d: "M6 15H5a2 2 0 0 1-2-2v-1", key: "bl" }],
    ["rect", { height: "16", key: "page", rx: "1", width: "8", x: "8", y: "6" }],
  ],
});
