import {
  ELEMENT_SPEC_MAX_BYTES,
  ELEMENT_SPEC_MAX_KEYFRAMES,
  ELEMENT_SPEC_MAX_NODES,
  ELEMENT_SPEC_MAX_RULES,
  elementSpecSchema,
} from "@repo/contract/reference/element-spec";
import type { ElementSpec, ElementSpecNode } from "@repo/contract/reference/element-spec";

const INHERITED = new Set([
  "-webkit-font-smoothing",
  "color",
  "cursor",
  "font-family",
  "font-feature-settings",
  "font-size",
  "font-style",
  "font-variant-numeric",
  "font-weight",
  "letter-spacing",
  "line-height",
  "text-align",
  "text-shadow",
  "text-transform",
  "white-space",
]);

const PROPERTIES = new Map<string, string[] | null>([
  ["display", null],
  ["position", ["static"]],
  ["top", ["auto"]],
  ["right", ["auto"]],
  ["bottom", ["auto"]],
  ["left", ["auto"]],
  ["z-index", ["auto"]],
  ["box-sizing", ["content-box"]],
  ["margin", ["0px"]],
  ["padding", ["0px"]],
  ["min-width", ["auto", "0px"]],
  ["max-width", ["none"]],
  ["min-height", ["auto", "0px"]],
  ["max-height", ["none"]],
  ["aspect-ratio", ["auto"]],
  ["flex-direction", ["row"]],
  ["flex-wrap", ["nowrap"]],
  ["flex-grow", ["0"]],
  ["flex-shrink", ["1"]],
  ["flex-basis", ["auto"]],
  ["justify-content", ["normal"]],
  ["align-items", ["normal"]],
  ["align-self", ["auto"]],
  ["gap", ["normal"]],
  ["grid-template-columns", ["none"]],
  ["grid-template-rows", ["none"]],
  ["grid-column", ["auto"]],
  ["grid-row", ["auto"]],
  ["overflow", ["visible"]],
  ["object-fit", ["fill"]],
  ["color", null],
  ["background-color", ["rgba(0, 0, 0, 0)"]],
  ["background-image", ["none"]],
  ["border-top", null],
  ["border-right", null],
  ["border-bottom", null],
  ["border-left", null],
  ["border-radius", ["0px"]],
  ["outline", null],
  ["box-shadow", ["none"]],
  ["opacity", ["1"]],
  ["transform", ["none"]],
  ["transform-origin", null],
  ["filter", ["none"]],
  ["backdrop-filter", ["none"]],
  ["mix-blend-mode", ["normal"]],
  ["clip-path", ["none"]],
  ["mask-image", ["none"]],
  ["transition-property", null],
  ["transition-duration", null],
  ["transition-timing-function", null],
  ["transition-delay", null],
  ["animation-name", ["none"]],
  ["animation-duration", null],
  ["animation-timing-function", null],
  ["animation-delay", null],
  ["animation-iteration-count", null],
  ["animation-direction", null],
  ["animation-fill-mode", null],
  ["will-change", ["auto"]],
  ["pointer-events", ["auto"]],
  ["user-select", ["auto"]],
  ["cursor", ["auto"]],
  ["font-family", null],
  ["font-size", null],
  ["font-weight", null],
  ["font-style", ["normal"]],
  ["line-height", null],
  ["letter-spacing", ["normal"]],
  ["text-align", ["start"]],
  ["text-transform", ["none"]],
  ["text-decoration-line", ["none"]],
  ["text-shadow", ["none"]],
  ["white-space", ["normal"]],
  ["font-feature-settings", ["normal"]],
  ["font-variant-numeric", ["normal"]],
  ["-webkit-font-smoothing", ["auto"]],
]);

const STATE =
  /:(?:hover|focus-visible|focus-within|focus|active|checked|disabled|open|placeholder-shown)\b/gu;

const SKIPPED = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "LINK", "META"]);

const quiet = (style: CSSStyleDeclaration, property: string, value: string) => {
  if (property.startsWith("border-") && property !== "border-radius") {
    return value.startsWith("0px");
  }

  if (property === "outline") {
    return style.getPropertyValue("outline-style") === "none";
  }

  if (property.startsWith("transition-")) {
    return style
      .getPropertyValue("transition-duration")
      .split(",")
      .every((part) => part.trim() === "0s");
  }

  if (property.startsWith("animation-") && property !== "animation-name") {
    return style.getPropertyValue("animation-name") === "none";
  }

  if (property === "transform-origin") {
    return style.getPropertyValue("transform") === "none";
  }

  return PROPERTIES.get(property)?.includes(value) ?? false;
};

const stylesOf = (style: CSSStyleDeclaration, parent: CSSStyleDeclaration | null) => {
  const styles: Record<string, string> = {};

  for (const property of PROPERTIES.keys()) {
    const value = style.getPropertyValue(property).trim();

    if (
      value === "" ||
      quiet(style, property, value) ||
      (parent !== null &&
        INHERITED.has(property) &&
        parent.getPropertyValue(property).trim() === value)
    ) {
      continue;
    }

    styles[property] = value.slice(0, 600);
  }

  return styles;
};

const pseudoOf = (element: Element, which: "::after" | "::before") => {
  const style = getComputedStyle(element, which);
  const content = style.getPropertyValue("content");

  if (content === "none" || content === "normal" || content === "") {
    return null;
  }

  return { content: content.slice(0, 600), ...stylesOf(style, getComputedStyle(element)) };
};

const ownText = (element: Element) =>
  [...element.childNodes]
    .flatMap((node) => (node.nodeType === Node.TEXT_NODE ? [node.textContent ?? ""] : []))
    .join(" ")
    .replaceAll(/\s+/gu, " ")
    .trim()
    .slice(0, 200);

const round = (value: number) => Math.round(value * 10) / 10;

const walk = (root: Element) => {
  const found: { element: Element; path: string }[] = [];
  let total = 0;

  const visit = (element: Element, path: string) => {
    if (SKIPPED.has(element.tagName)) {
      return;
    }

    total += 1;

    if (found.length < ELEMENT_SPEC_MAX_NODES) {
      found.push({ element, path });
    }

    if (element.namespaceURI === "http://www.w3.org/2000/svg" && path !== "") {
      return;
    }

    for (const [index, child] of [...element.children].entries()) {
      visit(child, path === "" ? String(index) : `${path}.${index}`);
    }
  };

  visit(root, "");

  return { found, truncated: total - found.length };
};

interface RuleScan {
  baseRules: string[];
  keyframes: Map<string, string>;
  stateRules: string[];
}

const matchesAny = (selector: string, elements: Element[]) => {
  try {
    return elements.some((element) => element.matches(selector));
  } catch {
    return false;
  }
};

const resolveNesting = (selector: string, parent: string) => {
  if (parent === "") {
    return selector;
  }

  return selector.includes("&") ? selector.replaceAll("&", parent) : `${parent} ${selector}`;
};

const scanRules = (elements: Element[]) => {
  const scan: RuleScan = { baseRules: [], keyframes: new Map(), stateRules: [] };

  const visit = (rules: CSSRuleList, parent: string, wrap: (text: string) => string) => {
    for (const rule of rules) {
      if (rule instanceof CSSKeyframesRule) {
        scan.keyframes.set(rule.name, rule.cssText);
      } else if (rule instanceof CSSStyleRule) {
        const selector = resolveNesting(rule.selectorText, parent);
        const base = selector.replaceAll(STATE, "").replaceAll(/\s*,\s*/gu, ", ");
        const stated = base !== selector;

        if (matchesAny(base || "*", elements)) {
          const text = wrap(`${selector} { ${rule.style.cssText} }`);

          (stated ? scan.stateRules : scan.baseRules).push(text);
        }

        if (rule.cssRules.length > 0) {
          visit(rule.cssRules, selector, wrap);
        }
      } else if (rule instanceof CSSMediaRule) {
        visit(rule.cssRules, parent, (text) => wrap(`@media ${rule.conditionText} { ${text} }`));
      } else if (rule instanceof CSSGroupingRule) {
        visit(rule.cssRules, parent, wrap);
      }
    }
  };

  for (const sheet of document.styleSheets) {
    try {
      visit(sheet.cssRules, "", (text) => text);
    } catch {
      continue;
    }
  }

  return scan;
};

const VARIABLE = /var\(\s*(?<name>--[\w-]+)/gu;

const variablesOf = (texts: string[], root: Element) => {
  const style = getComputedStyle(root);

  const names = new Set(
    texts.flatMap((text) => [...text.matchAll(VARIABLE)].map((match) => match.groups?.name ?? "")),
  );

  const variables: Record<string, string> = {};

  for (const name of [...names].filter(Boolean).slice(0, 60)) {
    const value = style.getPropertyValue(name).trim();

    if (value) {
      variables[name] = value.slice(0, 300);
    }
  }

  return variables;
};

/**
 * Reads what a picked element is made of from the live page: computed styles for it and its first
 * descendants, the stylesheet rules that change them on hover, focus or press, the keyframes their
 * animations run, the custom properties those rules use, and the fonts. Trimmed to fit the
 * reference's limit; undefined when it can't be read.
 */
export const specFor = (root: Element) => {
  const origin = root.getBoundingClientRect();
  const { found, truncated } = walk(root);
  const elements = found.map((entry) => entry.element);
  const parents = new Map<Element, CSSStyleDeclaration>();

  const nodes = found.map(({ element, path }) => {
    const style = getComputedStyle(element);
    parents.set(element, style);

    const parentStyle =
      path === "" ? null : ((element.parentElement && parents.get(element.parentElement)) ?? null);

    const box = element.getBoundingClientRect();
    const classes = element.getAttribute("class")?.trim().slice(0, 300);
    const text = ownText(element);

    return {
      after: pseudoOf(element, "::after") ?? undefined,
      before: pseudoOf(element, "::before") ?? undefined,
      box: {
        height: round(box.height),
        width: round(box.width),
        x: round(box.left - origin.left),
        y: round(box.top - origin.top),
      },
      classes: classes === undefined || classes === "" ? undefined : classes,
      path,
      styles: stylesOf(style, parentStyle),
      tag: element.tagName.toLowerCase(),
      text: text || undefined,
    } satisfies ElementSpecNode;
  });

  const scan = scanRules(elements);

  const animations = new Set(
    nodes.flatMap((node) =>
      (node.styles["animation-name"] ?? "").split(",").map((name) => name.trim()),
    ),
  );

  const keyframes = [...animations]
    .flatMap((name) => {
      const text = scan.keyframes.get(name);

      return text === undefined ? [] : [text.slice(0, 3000)];
    })
    .slice(0, ELEMENT_SPEC_MAX_KEYFRAMES);

  const stateRules = scan.stateRules
    .map((text) => text.slice(0, 1500))
    .slice(0, ELEMENT_SPEC_MAX_RULES);

  const fonts = [
    ...new Set(
      nodes
        .map((node) => node.styles["font-family"])
        .filter((font): font is string => font !== undefined),
    ),
  ]
    .map((font) => font.slice(0, 200))
    .slice(0, 20);

  const spec = {
    devicePixelRatio: window.devicePixelRatio,
    fonts,
    keyframes,
    nodes,
    stateRules,
    truncated,
    variables: variablesOf([...scan.baseRules, ...stateRules, ...keyframes], root),
    viewport: { height: window.innerHeight, width: window.innerWidth },
  } satisfies ElementSpec;

  const fit: (count: number) => ElementSpec | undefined = (count) => {
    const trimmed = {
      ...spec,
      nodes: nodes.slice(0, count),
      truncated: truncated + nodes.length - count,
    };

    if (JSON.stringify(trimmed).length <= ELEMENT_SPEC_MAX_BYTES) {
      const parsed = elementSpecSchema.safeParse(trimmed);

      return parsed.success ? parsed.data : undefined;
    }

    return count > 1 ? fit(Math.floor(count * 0.75)) : undefined;
  };

  return fit(nodes.length);
};
