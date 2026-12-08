const NAME_MAX = 60;

const SHORT_TEXT_MAX = 40;

const ROLE_KINDS = new Map([
  ["alert", "alert"],
  ["button", "button"],
  ["checkbox", "checkbox"],
  ["combobox", "combobox"],
  ["dialog", "dialog"],
  ["link", "link"],
  ["listbox", "list"],
  ["menu", "menu"],
  ["navigation", "navigation"],
  ["progressbar", "progress bar"],
  ["radiogroup", "radio group"],
  ["slider", "slider"],
  ["switch", "switch"],
  ["tab", "tab"],
  ["tablist", "tabs"],
  ["tooltip", "tooltip"],
]);

const TAG_KINDS = new Map([
  ["a", "link"],
  ["article", "card"],
  ["button", "button"],
  ["canvas", "canvas"],
  ["dialog", "dialog"],
  ["footer", "footer"],
  ["form", "form"],
  ["header", "header"],
  ["img", "image"],
  ["input", "field"],
  ["nav", "navigation"],
  ["ol", "list"],
  ["select", "select"],
  ["svg", "icon"],
  ["table", "table"],
  ["textarea", "field"],
  ["ul", "list"],
  ["video", "video"],
]);

const squash = (text: string | null | undefined) => (text ?? "").replaceAll(/\s+/gu, " ").trim();

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const cut = (text: string) =>
  text.length > NAME_MAX ? `${text.slice(0, NAME_MAX - 1).replace(/\s+\S*$/u, "")}…` : text;

/** What a capture can be named after: what it is, what it says, and the page it is on. */
export interface NameContext {
  kind: string;
  site: string;
  text: string;
  title: string;
}

/** A name for an element: "Sign up button", or "Slider on linear.app" when it says nothing. */
export const elementName = ({ kind, site, text }: Omit<NameContext, "title">) => {
  if (text === "") {
    return cut(capitalize(`${kind || "element"} on ${site}`));
  }

  const named = kind === "" || text.toLowerCase().endsWith(kind) ? text : `${text} ${kind}`;

  return cut(capitalize(named));
};

/** A name for a capture of the page, or of an area no one element fills. */
export const pageName = ({ site, title }: Pick<NameContext, "site" | "title">) =>
  cut(capitalize(title || site));

const kindOf = (element: Element) =>
  ROLE_KINDS.get(element.getAttribute("role") ?? "") ??
  TAG_KINDS.get(element.localName.toLowerCase()) ??
  "";

const textOf = (element: Element) => {
  const labels = ["aria-label", "alt", "title", "placeholder"].map((name) =>
    squash(element.getAttribute(name)),
  );

  const heading = element.querySelector("h1, h2, h3, h4, h5, h6, legend, figcaption");
  const html = element instanceof HTMLElement ? element : undefined;
  // oxlint-disable-next-line unicorn/prefer-dom-node-text-content -- only what is visible, with blocks kept apart
  const text = squash(html?.innerText);
  const slot = html?.dataset.slot ?? html?.dataset.component;

  return (
    [
      ...labels,
      squash(heading?.textContent),
      text.length <= SHORT_TEXT_MAX ? text : "",
      squash(slot?.replaceAll(/[-_]+/gu, " ")),
    ].find(Boolean) ?? ""
  );
};

const siteOf = () => location.hostname.replace(/^www\./u, "") || "this page";

/** The name the dialog opens with, read from the element or the page's title. */
export const suggestName = (element: Element | undefined) =>
  element === undefined
    ? pageName({ site: siteOf(), title: squash(document.title) })
    : elementName({ kind: kindOf(element), site: siteOf(), text: textOf(element) });

/** The name a capture gets once its suggested one is cleared: nothing the page says goes back in. */
export const neutralName = (element: Element | undefined) =>
  elementName({ kind: element ? kindOf(element) : "capture", site: siteOf(), text: "" });
