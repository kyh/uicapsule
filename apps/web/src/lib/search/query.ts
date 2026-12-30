import { fromHex } from "@repo/service/search/visual";
import { z } from "zod";
import { discoverySlugs } from "@repo/contract/reference/shared-tags";

const tags = discoverySlugs;
const hex = /^#[0-9a-f]{6}$/iu;

export const searchInput = z.object({
  colors: z.array(z.string().regex(hex)).max(5).optional().describe("Preferred palette in #RRGGBB"),
  image: z
    .string()
    .max(1_400_000)
    .regex(/^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/u)
    .optional()
    .describe("Screenshot data URL. JPEG, PNG or WebP up to 1 MB"),
  installable: z.boolean().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).max(100_000).default(0),
  query: z.string().trim().max(400).optional(),
  tags: z
    .array(z.enum(tags))
    .max(tags.length)
    .optional()
    .describe(
      "Require every specified component, pattern, style, topic, interaction, motion, material, platform or technique tag",
    ),
});

export type SearchInput = z.infer<typeof searchInput>;

const colors = new Map(
  Object.entries({
    amber: "#ffbf00",
    black: "#000000",
    blue: "#2864ee",
    brown: "#855230",
    cyan: "#00ddee",
    dark: "#17171a",
    gray: "#888888",
    green: "#22bb55",
    grey: "#888888",
    indigo: "#5146cd",
    light: "#fafafa",
    lime: "#99dd22",
    navy: "#12235b",
    orange: "#ff8620",
    pink: "#ef64ad",
    purple: "#9333ea",
    red: "#ed3636",
    teal: "#149990",
    violet: "#8844ff",
    white: "#ffffff",
    yellow: "#ffdc25",
  }),
);

const concepts = [
  ["knob", "rotary", "dial", "wheel"],
  ["slider", "range", "scrubber"],
  ["toggle", "switch"],
  ["button", "press"],
  ["loading", "loader", "spinner"],
  ["bouncy", "bounce", "bounces", "elastic", "spring", "rubber", "stretches"],
  ["physical", "tactile", "skeuomorphic", "skeuomorphism"],
  ["retro", "vintage", "nostalgic"],
  ["minimal", "clean", "simple"],
  ["glass", "glassy", "glassmorphism"],
  ["metallic", "metal", "chrome"],
  ["inertia", "momentum", "inertial"],
  ["shaders", "shader", "glsl", "wgsl"],
  ["morph", "morphing"],
  ["stagger", "staggered"],
  ["drag", "dragging", "draggable"],
  ["hover", "hovering"],
  ["swipe", "swiping", "flick"],
  ["navigation", "nav", "menu"],
];

const stop = new Set(
  "a an and the that for with of in on like is to me show find i want it when you".split(" "),
);

export const rewrite = (input: SearchInput) => {
  const raw = input.query?.toLowerCase() ?? "";

  const words =
    raw
      .replaceAll(/\bpress and hold\b/gu, "long-press")
      .match(/\blong[ -]press\b|#[a-f0-9]{6}\b|[\p{L}\p{N}]+/gu) ?? [];

  const palette = [];
  const keywords = [];
  const semantic = [];
  const inferred = new Set<string>();

  for (const token of words.slice(0, 48)) {
    const word = token.replace(" ", "-");
    const value = colors.get(word) ?? (hex.test(word) ? word : undefined);

    if (value !== undefined) {
      if (palette.length < 5) {
        palette.push({ accent: /\baccent[s]?\b/u.test(raw), color: fromHex(value) });
      }

      continue;
    }

    semantic.push(word);

    if (stop.has(word)) {
      continue;
    }

    const term =
      word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;

    const synonyms = concepts.find((group) => group.includes(word) || group.includes(term)) ?? [];
    const tag = tags.find((t) => t === word || t === `${term}s` || synonyms.includes(t));

    if (tag !== undefined) {
      inferred.add(tag);
    }

    if (tag === undefined || !tags.includes(word)) {
      keywords.push({ synonyms, term });
    }
  }

  return {
    inferred,
    keywords,
    palette:
      input.colors !== undefined && input.colors.length > 0
        ? input.colors.map((value) => ({ accent: false, color: fromHex(value) }))
        : palette,
    raw,
    semantic: keywords.length ? semantic.join(" ") : "",
    words: semantic.join(" "),
  };
};
