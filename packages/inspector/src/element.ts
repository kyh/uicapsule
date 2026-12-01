const isUnique = (selector: string) => {
  try {
    return document.querySelectorAll(selector).length === 1;
  } catch {
    return false;
  }
};

const segmentFor = (element: Element) => {
  const tag = element.localName;
  const { parentElement } = element;

  if (!parentElement) {
    return tag;
  }

  const sameTag = [...parentElement.children].filter((child) => child.localName === tag);

  return sameTag.length === 1 ? tag : `${tag}:nth-of-type(${sameTag.indexOf(element) + 1})`;
};

/** A CSS selector that matches only `element`, anchored on the nearest id when there is one; empty once it left the page. */
export const selectorFor = (element: Element) => {
  if (!element.isConnected) {
    return "";
  }

  const segments: string[] = [];
  let current: Element | null = element;

  while (current && current !== document.documentElement) {
    if (current.id && isUnique(`#${CSS.escape(current.id)}`)) {
      segments.unshift(`#${CSS.escape(current.id)}`);
      break;
    }

    segments.unshift(segmentFor(current));

    if (isUnique(segments.join(" > "))) {
      break;
    }

    current = current.parentElement;
  }

  return segments.join(" > ");
};

/** A short human label for the element, like `video.hero-clip`. */
export const labelFor = (element: Element) => {
  const classes = [...element.classList].slice(0, 2);

  return [element.localName, ...classes].join(".");
};
