import {
  galleryTechniques,
  discoverySlugs,
  elementSlugs,
} from "@repo/contract/reference/shared-tags";

const rules: [string, RegExp][] = [
  ["buttons", /\bbuttons?\b/iu],
  ["carousels", /\b(?:carousel|widget stack|card stack)\b/iu],
  ["charts", /\bcharts?\b/iu],
  ["inputs", /\b(?:input|picker|composer|dictation|filter bar|pattern lock)\b/iu],
  ["loading", /\b(?:loading|spinners?|progress indicator)\b/iu],
  ["menus", /\b(?:menu|dropdown|sidebar)\b/iu],
  ["orbs", /\borbs?\b/iu],
  ["sliders", /\b(?:sliders?|dial|knob|scrubber)\b/iu],
  ["toggles", /\btoggle\b/iu],
  ["tooltips", /\btooltips?\b/iu],
  ["ai", /\b(?:ai|codex|chatgpt|image-gen|voice dictation|temperature knob)\b/iu],
  ["dashboards", /\b(?:dashboard|charts?|spreadsheet)\b/iu],
  ["drag", /\b(?:drag|dragging|draggable|reorder)\b/iu],
  ["hover", /\bhover(?:s|ing)?\b/iu],
  ["swipe", /\b(?:swip(?:e|ing)|flick)\b/iu],
  ["long-press", /\b(?:long[ -]press|press and hold)\b/iu],
  ["pinch", /\bpinch(?:ing)?\b/iu],
  ["spring", /\bspring(?:s|y)?\b/iu],
  ["morph", /\bmorph(?:s|ing)?\b/iu],
  ["stagger", /\bstagger(?:s|ed|ing)?\b/iu],
  ["inertia", /\b(?:inertia[l]?|momentum)\b/iu],
  ["physics", /\bphysics\b/iu],
  ["glass", /\bglass(?:y|morphism)?\b/iu],
  ["metallic", /\b(?:metal(?:lic)?|chrome|steel|aluminum)\b/iu],
  ["paper", /\bpaper\b/iu],
  ["plastic", /\bplastic\b/iu],
  ["neon", /\bneon\b/iu],
  ["macos", /\bmacos\b/iu],
  ["windows", /\b(?:microsoft windows|windows (?:xp|95|98|10|11))\b/iu],
  ["web", /\b(?:web(?:site| app)?|landing page|browser UI)\b/iu],
  ["webgl", /\bwebgl2?\b/iu],
  ["shaders", /\b(?:shaders?|glsl|wgsl)\b/iu],
  ["svg", /\bsvg\b/iu],
  ["canvas", /\b(?:html5? canvas|canvas api)\b/iu],
  ["css", /\bcss\b/iu],
  ["ios", /\b(?:ios|airdrop|dynamic island)\b/iu],
  ["android", /\b(?:android|material you|material 3)\b/iu],
  ["3d", /\b(?:3d|webgpu|webgl|voxel|raymarched|perspective)\b/iu],
  ["particles", /\b(?:particles?|starfield)\b/iu],
  ["landing-pages", /\blanding page\b/iu],
];

export const discoveryTags = (item: { name: string; description: string; tags: string[] }) => {
  const text = `${item.name} ${item.description}`;

  return [
    ...new Set([
      ...item.tags,
      ...rules.flatMap(([tag, pattern]) => (pattern.test(text) ? [tag] : [])),
    ]),
  ];
};

const signals: [string, RegExp][] = [
  ["macos", /\bmacos(?:chrome)?\b/iu],
  ["physics", /\b(?:physics|gravity|rigidBody)\b/iu],
  ["webgl", /\b(?:WebGLRenderer|WebGL2?RenderingContext|getContext\(\s*["']webgl2?["'])/u],
  ["shaders", /\b(?:gl_FragColor|fragmentShader|vertexShader|ShaderMaterial|createShader)\b/u],
  ["svg", /<(?:motion\.)?svg\b/u],
  ["canvas", /<canvas\b|\bOffscreenCanvas\b|createElement\(["']canvas["']\)/u],
  ["css", /@keyframes\b|\banimation(?:-name)?:/u],
  ["drag", /\b(?:onDragStart|onDragEnd|useDrag|dragConstraints)\b/u],
  ["hover", /\b(?:whileHover|onMouseEnter|onHoverStart)\b|:hover\b/u],
  ["swipe", /\b(?:onSwipe|useSwipeable)\b/u],
  ["pinch", /\b(?:onPinch|usePinch)\b/u],
  ["long-press", /\b(?:onLongPress|useLongPress|longPressTimer)\b/u],
  ["spring", /\buseSpring\b|\btype:\s*["']spring["']/u],
  ["stagger", /\bstagger(?:Children|\s*\()/u],
  ["inertia", /\btype:\s*["']inertia["']/u],
];

export const sourceTags = (files: { path: string; code: string }[]) => {
  const source = files
    .flatMap((file) =>
      /\.(?:[jt]sx?|css|glsl)$/u.test(file.path) && file.path !== "preview.tsx" ? [file.code] : [],
    )
    .join("\n");

  return signals.flatMap(([tag, pattern]) => (pattern.test(source) ? [tag] : []));
};

const predictedTags = new Set(
  discoverySlugs.filter(
    (tag) => !elementSlugs.has(tag) && !galleryTechniques.some((option) => option.slug === tag),
  ),
);

export const deriveAdditionalTags = (original: string[], source: string[], generated: string[]) =>
  [...new Set([...source, ...generated.filter((tag) => predictedTags.has(tag))])].filter(
    (tag) => !original.includes(tag),
  );
