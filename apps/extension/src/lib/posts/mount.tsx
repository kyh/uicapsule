import { createRoot } from "react-dom/client";
import { inspectorCss } from "@repo/inspector/styles";

import { mountToaster } from "../toaster/mount.tsx";
import { PostsApp } from "./app.tsx";
import { POSTS_CSS } from "./posts-styles.ts";

const PAGE_EVENTS = [
  "click",
  "dblclick",
  "keydown",
  "keypress",
  "keyup",
  "mousedown",
  "mouseup",
  "pointerdown",
  "pointerup",
];

/**
 * Mounts the one-click save in a shadow root, as the overlay is, its events stopped at the host so
 * the page (X's keyboard shortcuts, a pin's link) never reacts to them. `pick` opens "Save to" for
 * the post the page itself is about.
 */
export const mountPosts = () => {
  const host = document.createElement("uicapsule-posts");
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  const container = document.createElement("div");
  const root = createRoot(container);
  let pageAsks = 0;

  for (const type of PAGE_EVENTS) {
    host.addEventListener(type, (event) => {
      event.stopPropagation();
    });
  }

  container.className = "uic-inspector";
  style.textContent = inspectorCss + POSTS_CSS;
  shadow.append(style, container);
  document.documentElement.append(host);
  mountToaster();
  root.render(<PostsApp host={host} pageAsks={pageAsks} />);

  return {
    pick: () => {
      pageAsks += 1;
      root.render(<PostsApp host={host} pageAsks={pageAsks} />);
    },
  };
};
