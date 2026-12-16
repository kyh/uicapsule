import { z } from "zod";
import { useQuery } from "@tanstack/react-query";

const empty: Record<string, string[]> = {};

const loadTags = async () => {
  const response = await fetch("/api/search/tags");

  if (!response.ok) {
    throw new Error("Could not load indexed tags");
  }

  return z.record(z.string(), z.array(z.string())).parse(await response.json());
};

export const useIndexedTags = () =>
  useQuery({
    queryFn: loadTags,
    queryKey: ["indexed-tags"],
    retry: false,
    staleTime: 60_000,
  }).data ?? empty;
