export interface FacetOption {
  name: string;
  slug: string;
}

export const galleryElements: FacetOption[] = [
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

export const galleryStyles: FacetOption[] = [
  { name: "Minimal", slug: "minimal" },
  { name: "Geometric", slug: "geometric" },
  { name: "Skeuomorphism", slug: "skeuomorphism" },
  { name: "Pixel Art", slug: "pixel-art" },
  { name: "Colorful", slug: "colorful" },
  { name: "Cyberpunk", slug: "cyberpunk" },
  { name: "Silly", slug: "silly" },
];

const galleryPatterns: FacetOption[] = [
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

const galleryTopics: FacetOption[] = [
  { name: "AI interfaces", slug: "ai" },
  { name: "Dashboards", slug: "dashboards" },
  { name: "3D", slug: "3d" },
  { name: "Particles", slug: "particles" },
  { name: "Landing pages", slug: "landing-pages" },
];

const galleryInteractions: FacetOption[] = [
  { name: "Drag", slug: "drag" },
  { name: "Swipe", slug: "swipe" },
  { name: "Hover", slug: "hover" },
  { name: "Long press", slug: "long-press" },
  { name: "Pinch", slug: "pinch" },
];

const galleryMotions: FacetOption[] = [
  { name: "Spring", slug: "spring" },
  { name: "Morph", slug: "morph" },
  { name: "Stagger", slug: "stagger" },
  { name: "Inertia", slug: "inertia" },
  { name: "Physics", slug: "physics" },
];

const galleryMaterials: FacetOption[] = [
  { name: "Glass", slug: "glass" },
  { name: "Metallic", slug: "metallic" },
  { name: "Paper", slug: "paper" },
  { name: "Plastic", slug: "plastic" },
  { name: "Neon", slug: "neon" },
];

const galleryPlatforms: FacetOption[] = [
  { name: "iOS", slug: "ios" },
  { name: "Android", slug: "android" },
  { name: "macOS", slug: "macos" },
  { name: "Windows", slug: "windows" },
  { name: "Web", slug: "web" },
];

export const galleryTechniques: FacetOption[] = [
  { name: "WebGL", slug: "webgl" },
  { name: "Shaders", slug: "shaders" },
  { name: "SVG", slug: "svg" },
  { name: "Canvas", slug: "canvas" },
  { name: "CSS", slug: "css" },
];

const group = <Key extends string>(key: Key, label: string, options: FacetOption[]) => ({
  key,
  label,
  options,
  slugs: new Set(options.map((option) => option.slug)),
});

export const discoveryGroups = [
  group("element", "Components", galleryElements),
  group("pattern", "Patterns", galleryPatterns),
  group("style", "Styles", galleryStyles),
  group("topic", "Topics", galleryTopics),
  group("interaction", "Interaction", galleryInteractions),
  group("motion", "Motion", galleryMotions),
  group("material", "Material", galleryMaterials),
  group("platform", "Platform", galleryPlatforms),
  group("technique", "Technique", galleryTechniques),
];

export type DiscoveryKey = (typeof discoveryGroups)[number]["key"];

const labels = new Map(
  discoveryGroups.flatMap(({ options }) =>
    options.map<[string, string]>(({ slug, name }) => [slug, name]),
  ),
);

export const discoverySlugs = [...labels.keys()];
export const elementSlugs = new Set(galleryElements.map((option) => option.slug));
export const tagLabel = (slug: string) => labels.get(slug) ?? slug;
