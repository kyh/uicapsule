import { createRoot } from "react-dom/client";

import uiCss from "./ui.css?inline";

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

const PROPERTY = /@property\s+(?<name>--[\w-]+)\s*\{(?<body>[^}]*)\}/gu;
const INITIAL = /initial-value\s*:\s*(?<value>[^;]+)/u;

const shadowCss = (css: string) => {
  const initials = [...css.matchAll(PROPERTY)].map(({ groups }) => {
    const initial = groups?.body?.match(INITIAL)?.groups?.value?.trim() ?? "initial";

    return `${groups?.name}: ${initial};`;
  });

  return `@layer uic-properties { *, ::before, ::after, ::backdrop { ${initials.join(" ")} } }\n${css.replaceAll(":root", ":host")}`;
};

/**
 * Mounts a content script's UI in a shadow root of its own, with the site's components
 * (`@repo/ui`) and their Tailwind, so they look as they do on the web while no page CSS or
 * framework leaks in either way. A shadow root matches no `:root` and ignores `@property`, so the
 * theme's tokens move to `:host` and the registered properties' initial values are set on every
 * element, in a layer below Tailwind's own. It follows the system's dark mode, as the inspector
 * does, and stops its events at the host so the page (X's shortcuts, a pin's link) never reacts to
 * them. `container` is where portals (dialogs, popovers, toasts) go; `destroy` takes it all away.
 */
export const mountUiRoot = (tag: string, extraCss = "") => {
  const host = document.createElement(tag);
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  const container = document.createElement("div");
  const root = createRoot(container);
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  const controller = new AbortController();

  const followScheme = () => {
    container.classList.toggle("dark", dark.matches);
  };

  for (const type of PAGE_EVENTS) {
    host.addEventListener(
      type,
      (event) => {
        event.stopPropagation();
      },
      { signal: controller.signal },
    );
  }

  container.className = "uic-root";
  followScheme();
  dark.addEventListener("change", followScheme, { signal: controller.signal });
  style.textContent = shadowCss(uiCss) + extraCss;
  shadow.append(style, container);
  document.documentElement.append(host);

  return {
    container,
    destroy: () => {
      controller.abort();
      root.unmount();
      host.remove();
    },
    host,
    root,
  };
};
