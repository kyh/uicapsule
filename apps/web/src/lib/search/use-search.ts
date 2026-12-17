import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { elementSlugs } from "../content/content-categories.ts";

import type { SearchEntry } from "../content/content-data.ts";

export const pageSize = 12;

const SEARCH_DELAY_MS = 200;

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

  return z
    .array(
      z.object({
        name: z.string(),
        slug: z.string(),
        tags: z.array(z.string()),
        colors: z.array(z.string()).optional(),
        preview: z.url().optional(),
      }),
    )
    .parse(await response.json());
};

/** Results soon after typing pauses. New input aborts the request in flight. */
export const useResults = (body: string) => {
  const [result, setResult] = useState<{
    body: string;
    entries: SearchEntry[];
    error?: boolean;
  }>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const run = async () => {
      const entries = await fetchResults(body, signal).catch(() => null);

      if (!signal.aborted) {
        setResult({ body, entries: entries ?? [], error: entries === null });
      }
    };

    const timer = setTimeout(() => {
      void run();
    }, SEARCH_DELAY_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body]);

  return result?.body === body ? result : undefined;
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

const useScreenshot = () => {
  const [image, setImage] = useState("");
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

export const useFilters = () => {
  const [tags, setTags] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const screenshot = useScreenshot();

  const filters: Refinements = {
    addColor: (color) => {
      setOffset(0);
      setColors((current) => (current.includes(color) ? current : [...current, color].slice(-5)));
    },
    colors,
    tags,
    toggleColor: (color) => {
      setOffset(0);
      setColors((current) => toggle(current, color).slice(-5));
    },
    toggleTag: (tag) => {
      setOffset(0);
      setTags((current) =>
        elementSlugs.has(tag) && !current.includes(tag)
          ? [...current.filter((t) => !elementSlugs.has(t)), tag]
          : toggle(current, tag),
      );
    },
  };

  const choose = (file?: File) => {
    setOffset(0);
    screenshot.choose(file);
  };

  const update = (text: string) => {
    setOffset(0);
    setQuery(text);
  };

  const reset = () => {
    setColors([]);
    setTags([]);
    update("");
    choose();
  };

  const body = JSON.stringify({
    colors,
    image: screenshot.image || undefined,
    limit: pageSize + 1,
    offset,
    query: query.trim(),
    tags,
  });

  return {
    body,
    choose,
    error: screenshot.error,
    filters,
    image: screenshot.image,
    offset,
    query,
    reset,
    setOffset,
    update,
  };
};
