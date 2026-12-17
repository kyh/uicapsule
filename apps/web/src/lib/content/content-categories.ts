export interface ContentFilter {
  name: string;
  slug: string;
}

export const contentElements: ContentFilter[] = [
  { name: "Effects", slug: "effects" },
  { name: "Controls", slug: "controls" },
  { name: "Cards & Grids", slug: "cards-grids" },
  { name: "Navigation", slug: "navigation" },
  { name: "Data", slug: "data" },
  { name: "Pages", slug: "pages" },
  { name: "Design Systems", slug: "design-systems" },
];

const elementBadges = new Map([
  ["design-systems", "Design System"],
  ["pages", "Page"],
]);

export const elementBadge = (tags: readonly string[]) =>
  tags.map((tag) => elementBadges.get(tag)).find((badge) => badge !== undefined);

export const contentStyles: ContentFilter[] = [
  { name: "Minimal", slug: "minimal" },
  { name: "Geometric", slug: "geometric" },
  { name: "Skeuomorphism", slug: "skeuomorphism" },
  { name: "Pixel Art", slug: "pixel-art" },
  { name: "Colorful", slug: "colorful" },
  { name: "Cyberpunk", slug: "cyberpunk" },
  { name: "Silly", slug: "silly" },
];

const contentPatterns: ContentFilter[] = [
  { name: "Buttons", slug: "buttons" },
  { name: "Carousels", slug: "carousels" },
  { name: "Charts", slug: "charts" },
  { name: "Inputs & pickers", slug: "inputs" },
  { name: "Loading", slug: "loading" },
  { name: "Menus", slug: "menus" },
  { name: "Orbs", slug: "orbs" },
  { name: "Sliders & dials", slug: "sliders" },
  { name: "Toggles", slug: "toggles" },
  { name: "Tooltips", slug: "tooltips" },
];

const contentTopics: ContentFilter[] = [
  { name: "AI interfaces", slug: "ai" },
  { name: "Dashboards", slug: "dashboards" },
  { name: "3D", slug: "3d" },
  { name: "Particles", slug: "particles" },
  { name: "Landing pages", slug: "landing-pages" },
];

const contentInteractions: ContentFilter[] = [
  { name: "Drag", slug: "drag" },
  { name: "Swipe", slug: "swipe" },
  { name: "Hover", slug: "hover" },
  { name: "Long press", slug: "long-press" },
  { name: "Pinch", slug: "pinch" },
];

const contentMotions: ContentFilter[] = [
  { name: "Spring", slug: "spring" },
  { name: "Morph", slug: "morph" },
  { name: "Stagger", slug: "stagger" },
  { name: "Inertia", slug: "inertia" },
  { name: "Physics", slug: "physics" },
];

const contentMaterials: ContentFilter[] = [
  { name: "Glass", slug: "glass" },
  { name: "Metallic", slug: "metallic" },
  { name: "Paper", slug: "paper" },
  { name: "Plastic", slug: "plastic" },
  { name: "Neon", slug: "neon" },
];

const contentPlatforms: ContentFilter[] = [
  { name: "iOS", slug: "ios" },
  { name: "Android", slug: "android" },
  { name: "macOS", slug: "macos" },
  { name: "Windows", slug: "windows" },
  { name: "Web", slug: "web" },
];

export const contentTechniques: ContentFilter[] = [
  { name: "WebGL", slug: "webgl" },
  { name: "Shaders", slug: "shaders" },
  { name: "SVG", slug: "svg" },
  { name: "Canvas", slug: "canvas" },
  { name: "CSS", slug: "css" },
];

const group = <Key extends string>(key: Key, label: string, options: ContentFilter[]) => ({
  key,
  label,
  options,
  slugs: new Set(options.map((option) => option.slug)),
});

export const discoveryGroups = [
  group("element", "Components", contentElements),
  group("pattern", "Patterns", contentPatterns),
  group("style", "Styles", contentStyles),
  group("topic", "Topics", contentTopics),
  group("interaction", "Interaction", contentInteractions),
  group("motion", "Motion", contentMotions),
  group("material", "Material", contentMaterials),
  group("platform", "Platform", contentPlatforms),
  group("technique", "Technique", contentTechniques),
];

export type DiscoveryKey = (typeof discoveryGroups)[number]["key"];

const labels = new Map(
  discoveryGroups.flatMap(({ options }) =>
    options.map<[string, string]>(({ slug, name }) => [slug, name]),
  ),
);

export const discoverySlugs = [...labels.keys()];
export const elementSlugs = new Set(contentElements.map((option) => option.slug));
export const tagLabel = (slug: string) => labels.get(slug) ?? slug;

type GalleryView = "recent" | "recommended";

/** What the search panel applied: typed words, colors as #rrggbb, and whether a screenshot is held in this tab. */
interface GallerySearch {
  query: string;
  colors: string[];
  image: string;
}

export type GalleryFilter = Record<DiscoveryKey, string[]> & { view: GalleryView } & GallerySearch;

const hex = /^[0-9a-f]{6}$/u;

const groupOf = new Map(
  discoveryGroups.flatMap(({ key, slugs }) =>
    [...slugs].map<[string, DiscoveryKey]>((slug) => [slug, key]),
  ),
);

/** The filter with its discovery tags replaced by `tags`, each put in its own group. Unknown tags are dropped. */
export const withTags = (filter: GalleryFilter, tags: readonly string[]) => {
  const next = { ...filter };

  for (const { key } of discoveryGroups) {
    next[key] = tags.filter((tag) => groupOf.get(tag) === key).toSorted();
  }

  return next;
};

export const selectedTags = (filter: GalleryFilter) =>
  discoveryGroups.flatMap(({ key }) => filter[key]);

export const isSearching = (filter: GalleryFilter) =>
  filter.query !== "" || filter.colors.length > 0 || filter.image !== "";

export const parseGalleryFilter = (get: (key: string) => string | null | undefined) => {
  const filter: GalleryFilter = {
    element: [],
    interaction: [],
    material: [],
    motion: [],
    pattern: [],
    platform: [],
    style: [],
    technique: [],
    topic: [],
    view: get("view") === "recommended" ? "recommended" : "recent",
    query: (get("q") ?? "").trim().slice(0, 400),
    colors: [
      ...new Set(
        (get("color") ?? "")
          .toLowerCase()
          .split(",")
          .flatMap((value) => (hex.test(value.trim()) ? [`#${value.trim()}`] : [])),
      ),
    ].slice(0, 5),
    image: /^[a-z0-9]{1,16}$/u.test(get("image") ?? "") ? (get("image") ?? "") : "",
  };

  const legacy = (get("topic") ?? "")
    .toLowerCase()
    .split(",")
    .map((value) => value.trim())
    .filter((value) => ["ios", "android", "drag"].includes(value));

  for (const { key, slugs } of discoveryGroups) {
    const values = (get(key) ?? "")
      .toLowerCase()
      .split(",")
      .map((value) => value.trim());

    filter[key] = [
      ...new Set([...values, ...legacy].filter((value) => slugs.has(value))),
    ].toSorted();
  }

  return filter;
};

export const galleryParams = (filter: GalleryFilter) => {
  const params = new URLSearchParams();

  if (filter.query) {
    params.set("q", filter.query);
  }

  if (filter.colors.length) {
    params.set("color", filter.colors.map((color) => color.slice(1)).join(","));
  }

  if (filter.image) {
    params.set("image", filter.image);
  }

  if (filter.view !== "recent") {
    params.set("view", filter.view);
  }

  for (const { key } of discoveryGroups) {
    if (filter[key].length) {
      params.set(key, filter[key].join(","));
    }
  }

  return params;
};
