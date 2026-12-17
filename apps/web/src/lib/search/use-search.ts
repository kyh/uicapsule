import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { elementSlugs } from "../content/content-categories.ts";

const SCREENSHOT_KEY = "uicapsule:search-screenshot";

const session = () => {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
};

/** Keeps an applied screenshot for this tab; its data URL is too big for the address. */
export const storeScreenshot = (image: string) => {
  try {
    if (image) {
      session()?.setItem(SCREENSHOT_KEY, image);
    } else {
      session()?.removeItem(SCREENSHOT_KEY);
    }
  } catch (error) {
    console.warn("Could not keep the screenshot for this tab.", error);
  }
};

export const readScreenshot = () => session()?.getItem(SCREENSHOT_KEY) ?? "";

const fetchSlugs = async (body: string, signal: AbortSignal) => {
  const response = await fetch("/api/search", {
    body,
    headers: { "Content-Type": "application/json" },
    method: "POST",
    signal,
  });

  if (!response.ok) {
    throw new Error("Search failed");
  }

  return z
    .array(z.object({ slug: z.string() }))
    .parse(await response.json())
    .map(({ slug }) => slug);
};

/** Ranked slugs for an applied search. Keeps the last answer while the next is `pending`; undefined before the first. */
export const useSearchRanking = (search: { query: string; colors: string[]; image: boolean }) => {
  const body = JSON.stringify({
    colors: search.colors,
    image: search.image ? readScreenshot() || undefined : undefined,
    limit: 100,
    query: search.query,
  });

  const [result, setResult] = useState<{ body: string; slugs: string[]; error: boolean }>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const run = async () => {
      const slugs = await fetchSlugs(body, signal).catch(() => null);

      if (!signal.aborted) {
        setResult({ body, error: slugs === null, slugs: slugs ?? [] });
      }
    };

    void run();

    return () => {
      controller.abort();
    };
  }, [body]);

  return result && { ...result, pending: result.body !== body };
};

export interface Refinements {
  tags: string[];
  colors: string[];
  toggleTag: (tag: string) => void;
  addColor: (color: string) => void;
  toggleColor: (color: string) => void;
}

const toggle = (values: string[], value: string) =>
  values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

const useScreenshot = (initial: string) => {
  const [image, setImage] = useState(initial);
  const [error, setError] = useState("");
  const reader = useRef<FileReader | null>(null);
  useEffect(() => () => reader.current?.abort(), []);

  const choose = (file?: File) => {
    reader.current?.abort();
    setError("");
    setImage("");

    if (!file) {
      return;
    }

    if (file.size > 1_000_000) {
      setError("Choose a PNG, JPEG or WebP under 1 MB.");

      return;
    }

    const next = new FileReader();
    reader.current = next;
    next.addEventListener("load", () => {
      setImage(z.string().parse(next.result));
    });
    next.addEventListener("error", () => {
      setError("Could not open this image.");
    });
    next.readAsDataURL(file);
  };

  return { choose, error, image };
};

export const useFilters = (initial: {
  query: string;
  tags: string[];
  colors: string[];
  image: string;
}) => {
  const [tags, setTags] = useState(initial.tags);
  const [colors, setColors] = useState(initial.colors);
  const [query, setQuery] = useState(initial.query);
  const screenshot = useScreenshot(initial.image);

  const filters: Refinements = {
    addColor: (color) => {
      setColors((current) => (current.includes(color) ? current : [...current, color].slice(-5)));
    },
    colors,
    tags,
    toggleColor: (color) => {
      setColors((current) => toggle(current, color).slice(-5));
    },
    toggleTag: (tag) => {
      setTags((current) =>
        elementSlugs.has(tag) && !current.includes(tag)
          ? [...current.filter((t) => !elementSlugs.has(t)), tag]
          : toggle(current, tag),
      );
    },
  };

  const reset = () => {
    setColors([]);
    setTags([]);
    setQuery("");
    screenshot.choose();
  };

  return {
    choose: screenshot.choose,
    error: screenshot.error,
    filters,
    image: screenshot.image,
    query,
    reset,
    update: setQuery,
  };
};
