import { z } from "zod";

/** Most elements one spec describes: the picked element and its first descendants, in document order. */
export const ELEMENT_SPEC_MAX_NODES = 40;

/** Most CSS rules a spec carries for hover, focus and active states. */
export const ELEMENT_SPEC_MAX_RULES = 20;

/** Most `@keyframes` blocks a spec carries, for the animations its elements run. */
export const ELEMENT_SPEC_MAX_KEYFRAMES = 8;

/** Largest a spec may be once serialized, so one reference stays a small row. */
export const ELEMENT_SPEC_MAX_BYTES = 48 * 1024;

const styleMapSchema = z.record(z.string().max(60), z.string().max(600));

const elementSpecNodeSchema = z.object({
  path: z.string().max(120),
  tag: z.string().max(40),
  classes: z.string().max(300).optional(),
  text: z.string().max(200).optional(),
  box: z.object({ height: z.number(), width: z.number(), x: z.number(), y: z.number() }),
  styles: styleMapSchema,
  before: styleMapSchema.optional(),
  after: styleMapSchema.optional(),
});

export type ElementSpecNode = z.infer<typeof elementSpecNodeSchema>;

/**
 * What an element is made of, read from the live page when it was picked: computed styles for it
 * and its descendants, the stylesheet rules that change it on hover, focus or press, the keyframes
 * its animations run, the custom properties and fonts it uses. An agent rebuilds it from this
 * without the page. Each node's `path` is child indexes from the picked element (`""` is the element
 * itself, `"0.2"` its first child's third child), its `box` is in CSS pixels from the picked
 * element's top left, and its `styles` keep only values past the property's default, and inherited
 * ones only where they change.
 */
export const elementSpecSchema = z
  .object({
    /** The viewport it was read in, since media queries and units depend on it. */
    viewport: z.object({ height: z.number(), width: z.number() }),
    devicePixelRatio: z.number(),
    nodes: z.array(elementSpecNodeSchema).min(1).max(ELEMENT_SPEC_MAX_NODES),
    /** Nodes left out past the limit. */
    truncated: z.int().min(0),
    /** Rules from the page's stylesheets with `:hover`, `:focus`, `:active` and the like that match these elements. */
    stateRules: z.array(z.string().max(1500)).max(ELEMENT_SPEC_MAX_RULES),
    /** `@keyframes` blocks the elements' animations name. */
    keyframes: z.array(z.string().max(3000)).max(ELEMENT_SPEC_MAX_KEYFRAMES),
    /** Custom properties the element resolves, `--name` to value. */
    variables: z.record(z.string().max(80), z.string().max(300)),
    /** Font families the elements render with. */
    fonts: z.array(z.string().max(200)).max(20),
  })
  .refine((spec) => JSON.stringify(spec).length <= ELEMENT_SPEC_MAX_BYTES, {
    message: `Element spec over ${ELEMENT_SPEC_MAX_BYTES / 1024} KB`,
  });

export type ElementSpec = z.infer<typeof elementSpecSchema>;
