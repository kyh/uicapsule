import { BLOG, BOARD, DASHBOARD, GALLERY, LANDING, NOTES, mirrored, withCharts } from "./wireframe";
import type { Wireframe } from "./wireframe";

export interface IterationRequest {
  attachments: string[];
  prompt: string;
  /** Aborts when the user stops the reply or the dialog unmounts. */
  signal: AbortSignal;
  /** The version the prompt builds on. */
  wireframe: Wireframe;
}

export interface IterationResult {
  reply: string;
  /** Lines of the plan, text in backticks renders as code. */
  steps: string[];
  wireframe: Wireframe;
}

interface Move {
  match: RegExp;
  reply: string;
  step: string;
  apply: (wireframe: Wireframe) => Wireframe;
}

const LAYOUTS: Move[] = [
  {
    apply: () => LANDING,
    match: /landing|hero|marketing/iu,
    reply:
      "Rebuilt as a landing page: one loud headline, a single call to action and the image pushed hard against the right edge.",
    step: "Swapping the grid for `headline`, `cta` and `image`",
  },
  {
    apply: () => BLOG,
    match: /blog|article|journal/iu,
    reply:
      "Turned it into a personal blog. The newest post leads with its cover, and the older ones line up in the column beside it.",
    step: "Folding the widgets into `cover` and `recent posts`",
  },
  {
    apply: () => NOTES,
    match: /notes?\b|note taking|editor/iu,
    reply:
      "Here is a three pane note app: folders on the left, a list of notes, and most of the width for the page you are writing.",
    step: "Splitting the page into `folders`, `list` and `page`",
  },
  {
    apply: () => BOARD,
    match: /board|kanban|tasks?\b/iu,
    reply: "Laid it out as a board with four columns, so the cards can move left to right.",
    step: "Dividing the page into four `columns`",
  },
  {
    apply: () => GALLERY,
    match: /gallery|photos?\b|portfolio/iu,
    reply: "Made room for the pictures: one large frame, two small ones and a wide strip below.",
    step: "Replacing the panels with `image` frames",
  },
  {
    apply: () => DASHBOARD,
    match: /dashboard|admin|analytics/iu,
    reply: "Back to a dashboard, with the sidebar, the search header and two open widgets.",
    step: "Placing `sidebar`, `header` and `widgets`",
  },
];

const EDITS: Move[] = [
  {
    apply: (wireframe) => ({ ...wireframe, hardShadow: true, radius: 0, stroke: 2 }),
    match: /brutal|stark|sharp/iu,
    reply: "Removed the corner radii, thickened the lines and gave the page a hard shadow.",
    step: "Converting `rounded-xl` to `rounded-none`",
  },
  {
    apply: withCharts,
    match: /chart|data|graph|widget/iu,
    reply:
      "Filled the open widgets with sample data, a trend line first and weekly bars beside it.",
    step: "Drawing sample series into `widgets`",
  },
  {
    apply: (wireframe) => ({ ...wireframe, tone: 1 }),
    match: /light|white|bright/iu,
    reply: "Switched the paper to light and kept the contrast between panels and outlines.",
    step: "Inverting `zinc-950` to `zinc-100`",
  },
  {
    apply: (wireframe) => ({ ...wireframe, tone: 0 }),
    match: /\bdark/iu,
    reply: "Took the page back to dark, with the panels one step above the paper.",
    step: "Inverting `zinc-100` to `zinc-950`",
  },
  {
    apply: (wireframe) => ({ ...wireframe, hardShadow: false, radius: 14, stroke: 1 }),
    match: /(?<!remove the |remove )round|soft/iu,
    reply: "Softened every corner and brought the outlines back to a hairline.",
    step: "Raising `radius` to `14px`",
  },
  {
    apply: mirrored,
    match: /flip|mirror|swap|right/iu,
    reply: "Mirrored the layout, so the heavy column now closes the page instead of opening it.",
    step: "Mirroring the `grid` left to right",
  },
];

const SURPRISES = [GALLERY, BOARD, NOTES, LANDING, BLOG];

const surprise = (wireframe: Wireframe) => {
  const index = SURPRISES.findIndex(({ file }) => file === wireframe.file);

  return mirrored(SURPRISES[(index + 1) % SURPRISES.length] ?? GALLERY);
};

const FALLBACK: Move = {
  apply: surprise,
  match: /surprise/iu,
  reply:
    "Tried a composition you did not ask for. Scrub back if the last one was closer to what you had in mind.",
  step: "Shuffling the `grid` for a new composition",
};

const mentions = (prompt: string) => (move: Move) => move.match.test(prompt);

/** Canned designer: matches words in the prompt to wireframe moves. */
export const draftIteration = ({ prompt, wireframe }: IterationRequest) => {
  const layout = LAYOUTS.find(mentions(prompt));
  const edits = EDITS.filter(mentions(prompt));
  const matched = layout ? [layout, ...edits] : edits;
  const moves = matched.length > 0 ? matched : [FALLBACK];
  let next = wireframe;

  for (const { apply } of moves) {
    next = apply(next);
  }

  return {
    reply: moves
      .slice(0, 2)
      .map(({ reply }) => reply)
      .join(" "),
    steps: [
      `Reading ${wireframe.blocks.length} blocks in \`${wireframe.file}\``,
      ...moves.map(({ step }) => step),
      "Redrawing the wireframe",
    ],
    wireframe: next,
  } satisfies IterationResult;
};
