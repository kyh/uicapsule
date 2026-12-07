import { encodeBlob } from "./encoding.ts";
import { stitchPage } from "./capture.ts";
import type { PageTile } from "./capture.ts";
import { tileResultSchema } from "./messages.ts";

const PAGE_MAX_HEIGHT = 16_000;

const frames = async (count: number) => {
  const frame = Promise.withResolvers<null>();

  requestAnimationFrame(() => {
    frame.resolve(null);
  });
  await frame.promise;

  if (count > 1) {
    await frames(count - 1);
  }
};

const settle = async () => {
  await frames(2);

  const timer = Promise.withResolvers<null>();

  setTimeout(() => {
    timer.resolve(null);
  }, 120);
  await timer.promise;
};

const hideFloating = (host: Element | null) => {
  const hidden: { element: HTMLElement; value: string; priority: string }[] = [];

  for (const element of document.body.querySelectorAll("*")) {
    if (!(element instanceof HTMLElement) || element === host) {
      continue;
    }

    const { position } = getComputedStyle(element);

    if (position === "fixed" || position === "sticky") {
      hidden.push({
        element,
        priority: element.style.getPropertyPriority("visibility"),
        value: element.style.getPropertyValue("visibility"),
      });
      element.style.setProperty("visibility", "hidden", "important");
    }
  }

  return () => {
    for (const { element, priority, value } of hidden) {
      element.style.setProperty("visibility", value, priority);
    }
  };
};

/**
 * Captures the whole page: scrolls it a viewport at a time, screenshots each, hides fixed and
 * sticky elements after the first so headers don't repeat, then stitches them and scrolls back.
 * `host` is the overlay's own element, left alone.
 */
export const capturePage = async (host: Element | null) => {
  const start = { x: window.scrollX, y: window.scrollY };
  const viewport = window.innerHeight;
  const height = Math.min(document.documentElement.scrollHeight, PAGE_MAX_HEIGHT);
  const tops = Array.from({ length: Math.ceil(height / viewport) }, (_, index) => index * viewport);
  const tiles: PageTile[] = [];
  const restores: (() => void)[] = [];

  const shoot: (index: number) => Promise<void> = async (index) => {
    const top = tops[index];

    if (top === undefined) {
      return;
    }

    window.scrollTo({ behavior: "instant", left: 0, top });
    await settle();
    const result = tileResultSchema.parse(await browser.runtime.sendMessage({ type: "tile" }));

    if (!result.ok) {
      throw new Error(result.reason);
    }

    tiles.push({ dataUrl: result.dataUrl, scrollY: window.scrollY });

    if (restores.length === 0) {
      restores.push(hideFloating(host));
    }

    await shoot(index + 1);
  };

  try {
    await shoot(0);
  } finally {
    for (const restore of restores) {
      restore();
    }

    window.scrollTo({ behavior: "instant", left: start.x, top: start.y });
  }

  const image = await stitchPage(tiles, height, window.innerWidth);

  return {
    file: await encodeBlob(image, image.name),
    rect: { height, width: window.innerWidth, x: 0, y: 0 },
  };
};
