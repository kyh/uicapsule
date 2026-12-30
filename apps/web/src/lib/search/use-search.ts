import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";

import { elementSlugs } from "@repo/contract/reference/shared-tags";
import { searchAnswerSchema } from "./search-answer.ts";
import type { SearchAnswer } from "./search-answer.ts";

const SCREENSHOT_PREFIX = "uicapsule:search-screenshot:";
const SCREENSHOT_INDEX = "uicapsule:search-screenshots";
const SCREENSHOTS_KEPT = 3;

const session = () => {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
};

/** Keeps a screenshot for this tab under a short id, which the address carries in its place. The same image keeps its id; the last few are held, so Back finds earlier ones. */
export const storeScreenshot = (image: string) => {
  if (!image) {
    return "";
  }

  const storage = session();

  const known = (storage?.getItem(SCREENSHOT_INDEX) ?? "")
    .split(",")
    .find((key) => key !== "" && storage?.getItem(SCREENSHOT_PREFIX + key) === image);

  const id = known ?? crypto.randomUUID().replaceAll("-", "").slice(0, 12);

  try {
    const kept = (storage?.getItem(SCREENSHOT_INDEX) ?? "")
      .split(",")
      .filter((key) => key !== "" && key !== id);

    for (const old of kept.splice(0, Math.max(0, kept.length - SCREENSHOTS_KEPT + 1))) {
      storage?.removeItem(SCREENSHOT_PREFIX + old);
    }

    storage?.setItem(SCREENSHOT_PREFIX + id, image);
    storage?.setItem(SCREENSHOT_INDEX, [...kept, id].join(","));
  } catch (error) {
    console.warn("Could not keep the screenshot for this tab.", error);
  }

  return id;
};

export const readScreenshot = (id: string) =>
  id ? (session()?.getItem(SCREENSHOT_PREFIX + id) ?? "") : "";

const fetchResults = async (body: string, signal: AbortSignal) => {
  const response = await fetch("/api/search", {
    body,
    headers: { "Content-Type": "application/json" },
    method: "POST",
    signal,
  });

  if (!response.ok) {
    throw new Error("Search failed");
  }

  return {
    limited: response.headers.get("X-Search-Limited") === "1",
    results: searchAnswerSchema.array().parse(await response.json()),
  };
};

interface Ranking {
  key: string;
  results: SearchAnswer[];
  error: boolean;
  missing: boolean;
  limited: boolean;
}

/** Ranked results for an applied search. Keeps the last answer while the next is `pending`; undefined before the first. `missing` means the search was only a screenshot that is no longer in this tab, so nothing ran. `limited` means AI search was asked for but this hour's allowance is spent, so embedding search answered. */
export const useSearchRanking = (search: {
  query: string;
  colors: string[];
  image: string;
  mode: "standard" | "ai";
}) => {
  const key = JSON.stringify([search.query, search.colors, search.image, search.mode]);
  const [result, setResult] = useState<Ranking>();

  useEffect(() => {
    const [query, colors, id, mode] = z
      .tuple([z.string(), z.array(z.string()), z.string(), z.enum(["standard", "ai"])])
      .parse(JSON.parse(key));

    const image = readScreenshot(id);
    const missing = id !== "" && !image && !query && !colors.length;
    const controller = new AbortController();
    const { signal } = controller;

    const body = JSON.stringify({ colors, image: image || undefined, limit: 100, mode, query });

    const run = async () => {
      const found = missing
        ? { limited: false, results: [] }
        : await fetchResults(body, signal).catch(() => null);

      if (!signal.aborted) {
        setResult({
          error: found === null,
          key,
          limited: found?.limited ?? false,
          missing,
          results: found?.results ?? [],
        });
      }
    };

    void run();

    return () => {
      controller.abort();
    };
  }, [key]);

  return result && { ...result, pending: result.key !== key };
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
  const [reading, setReading] = useState(false);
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
    next.addEventListener("loadend", () => {
      setReading(false);
    });
    setReading(true);
    next.readAsDataURL(file);
  };

  return { choose, error, image, reading };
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

  const addColor = useCallback((color: string) => {
    setColors((current) => (current.includes(color) ? current : [...current, color].slice(-5)));
  }, []);

  const toggleColor = useCallback((color: string) => {
    setColors((current) => toggle(current, color).slice(-5));
  }, []);

  const toggleTag = useCallback((tag: string) => {
    setTags((current) =>
      elementSlugs.has(tag) && !current.includes(tag)
        ? [...current.filter((t) => !elementSlugs.has(t)), tag]
        : toggle(current, tag),
    );
  }, []);

  const filters = useMemo<Refinements>(
    () => ({ addColor, colors, tags, toggleColor, toggleTag }),
    [addColor, colors, tags, toggleColor, toggleTag],
  );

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
    reading: screenshot.reading,
    reset,
    update: setQuery,
  };
};
