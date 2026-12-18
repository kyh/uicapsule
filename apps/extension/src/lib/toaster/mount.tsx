import { createRoot } from "react-dom/client";
import { Toaster } from "@repo/ui/components/toast";

import toasterCss from "./toaster.css?inline";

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
 * Mounts the site's own toaster (`toast` from `@repo/ui/components/toast`) in a shadow root of its
 * own, so Tailwind's reset there never touches the overlay or "Save to". A shadow root matches no
 * `:root` and ignores `@property`, so the theme's tokens move to `:host` and the registered
 * properties' initial values are set on every element, in a layer below Tailwind's own. It follows the system's dark mode,
 * as the inspector does.
 */
export const mountToaster = () => {
  const host = document.createElement("uicapsule-toasts");
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  const container = document.createElement("div");
  const dark = window.matchMedia("(prefers-color-scheme: dark)");

  for (const type of PAGE_EVENTS) {
    host.addEventListener(type, (event) => {
      event.stopPropagation();
    });
  }

  const followScheme = () => {
    container.classList.toggle("dark", dark.matches);
  };

  container.className = "uic-toasts";
  followScheme();
  dark.addEventListener("change", followScheme);
  style.textContent = shadowCss(toasterCss);
  shadow.append(style, container);
  document.documentElement.append(host);
  createRoot(container).render(<Toaster container={container} />);
};

const PROPERTY = /@property\s+(?<name>--[\w-]+)\s*\{(?<body>[^}]*)\}/gu;
const INITIAL = /initial-value\s*:\s*(?<value>[^;]+)/u;

const shadowCss = (css: string) => {
  const initials = [...css.matchAll(PROPERTY)].map(({ groups }) => {
    const initial = groups?.body?.match(INITIAL)?.groups?.value?.trim() ?? "initial";

    return `${groups?.name}: ${initial};`;
  });

  return `@layer uic-properties { *, ::before, ::after, ::backdrop { ${initials.join(" ")} } }\n${css.replaceAll(":root", ":host")}`;
};
