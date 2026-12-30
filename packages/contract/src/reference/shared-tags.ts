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

const meanings = {
  "3d": ["three-d"],
  ai: ["ai-interface", "ai-interfaces"],
  buttons: ["button"],
  "cards-grids": ["card", "cards", "grid", "grids"],
  carousels: ["carousel"],
  charts: ["chart", "graph", "graphs"],
  controls: ["control"],
  dashboards: ["dashboard"],
  "design-systems": ["design-system"],
  drag: ["drag-and-drop", "drag-to-reorder", "draggable", "dragging", "reorder"],
  effects: ["effect"],
  geometric: ["geometry"],
  glass: ["frosted-glass", "glassmorphism", "glassy", "liquid-glass"],
  hover: ["hover-effect", "hovering"],
  inertia: ["momentum"],
  inputs: ["date-picker", "input", "picker", "pickers"],
  ios: ["iphone"],
  "landing-pages": ["landing", "landing-page"],
  loading: ["loader", "loaders", "shimmer", "skeleton", "spinner", "spinners"],
  "long-press": ["hold", "hold-to-confirm", "press-and-hold"],
  menus: ["context-menu", "dropdown", "dropdowns", "menu"],
  metallic: ["chrome", "metal"],
  minimal: ["minimalism", "minimalist"],
  morph: ["morphing"],
  navigation: ["nav", "navbar", "tab-bar"],
  orbs: ["orb"],
  pages: ["page"],
  particles: ["particle"],
  pinch: ["pinch-to-zoom"],
  "pixel-art": ["pixel", "pixelated"],
  shaders: ["glsl", "shader", "wgsl"],
  skeuomorphism: ["skeuomorphic"],
  sliders: ["dial", "dials", "knob", "knobs", "scrubber", "slider"],
  spring: ["bounce", "bouncy", "spring-animation", "springs", "springy"],
  stagger: ["staggered"],
  swipe: ["flick", "swipe-to-dismiss", "swiping"],
  toggles: ["switch", "switches", "toggle"],
  tooltips: ["tooltip"],
};

const sharedByWord = new Map([
  ...Object.entries(meanings).flatMap(([slug, words]) =>
    words.map<[string, string]>((word) => [word, slug]),
  ),
  ...discoverySlugs.map<[string, string]>((slug) => [slug, slug]),
]);

/** The shared tags that `tags`, in anyone's words, stand for: "knob" is `sliders`, "client-x" is none. */
export const sharedTagsOf = (tags: readonly string[]) => [
  ...new Set(tags.flatMap((tag) => sharedByWord.get(tag) ?? [])),
];

/**
 * Every tag a reference is found under: its owner's as they typed them, the shared ones those stand
 * for, and the shared ones the model saw (`visualTags`). A filter finds any kind of reference by them.
 */
export const searchableTags = (tags: readonly string[], visualTags: readonly string[] = []) => [
  ...new Set([...tags, ...sharedTagsOf(tags), ...visualTags]),
];
