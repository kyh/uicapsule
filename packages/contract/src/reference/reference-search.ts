import { normalizeTag } from "./reference-schema.ts";

/** What a search reads of a reference. */
export interface Searchable {
  author: { name: string } | null;
  description: string;
  links: string[];
  name: string;
  source: { url: string } | null;
  tags: string[];
}

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 1);

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./u, "");
  } catch {
    return "";
  }
};

const fieldsOf = (reference: Searchable) => [
  { text: `${reference.name} ${reference.tags.join(" ")}`, weight: 3 },
  {
    text: [reference.author?.name ?? "", reference.source ? hostOf(reference.source.url) : ""].join(
      " ",
    ),
    weight: 2,
  },
  {
    text: [reference.description, reference.source?.url ?? "", ...reference.links].join(" "),
    weight: 1,
  },
];

const scoreOf = (reference: Searchable, query: string[]) => {
  const fields = fieldsOf(reference).map((field) => ({ ...field, words: words(field.text) }));
  let matched = 0;
  let score = 0;

  for (const term of query) {
    const best = Math.max(
      0,
      ...fields.map((field) =>
        field.words.some((word) => word.startsWith(term)) ? field.weight : 0,
      ),
    );

    if (best > 0) {
      matched += 1;
      score += best;
    }
  }

  return { matched, score };
};

/**
 * The references that match a search, best first: each query word is matched as a word prefix
 * against the name, tags, author, page host, note and links, and a reference matching none is left
 * out. Every tag given must be on a result. With no query, they keep their order (newest first).
 */
export const matchReferences = <T extends Searchable>(
  references: T[],
  { limit, query = "", tags = [] }: { limit: number; query?: string; tags?: string[] },
) => {
  const wanted = tags.map(normalizeTag).filter(Boolean);
  const terms = [...new Set(words(query))];

  const tagged = references.filter((reference) =>
    wanted.every((tag) => reference.tags.includes(tag)),
  );

  const ranked =
    terms.length === 0
      ? tagged
      : tagged
          .flatMap((reference, index) => {
            const entry = { index, reference, ...scoreOf(reference, terms) };

            return entry.matched > 0 ? [entry] : [];
          })
          .toSorted((a, b) => b.matched - a.matched || b.score - a.score || a.index - b.index)
          .map((entry) => entry.reference);

  return { references: ranked.slice(0, limit), total: ranked.length };
};

/** Every tag across the references, most used first, then by name. */
export const tagCounts = (references: { tags: string[] }[]) => {
  const counts = new Map<string, number>();

  for (const reference of references) {
    for (const tag of reference.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return [...counts]
    .map(([tag, count]) => ({ count, tag }))
    .toSorted((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
};
