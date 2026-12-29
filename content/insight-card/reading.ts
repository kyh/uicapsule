export interface InsightClaim {
  text: string;
  /** Passages of the summary that back the claim, quoted word for word. */
  evidence?: readonly string[];
}

export interface ReadWord {
  id: number;
  text: string;
  /** When the eye reaches the word and leaves it, as fractions of the whole read. */
  from: number;
  to: number;
  /** Claims this word is evidence for. */
  claims: readonly number[];
}

interface Draft {
  text: string;
  cost: number;
  claims: readonly number[];
}

/** The share of the read a word takes to cool down once the eye has passed. */
export const SETTLE_SPAN = 0.14;

const SECTION_PAUSE = 5;
const CLAIM_PAUSE = 2.5;
const STOP_PAUSE = 2.2;

const draftWords = (text: string, claimsAt: (from: number, to: number) => number[] = () => []) =>
  Array.from(text.matchAll(/\S+/gu), (match) => {
    const [word] = match;
    const stop = /[,.;:]$/u.test(word) ? STOP_PAUSE : 0;

    const draft: Draft = {
      claims: claimsAt(match.index, match.index + word.length),
      cost: 1 + word.length * 0.14 + stop,
      text: word,
    };

    return draft;
  });

const spansOf = (summary: string, claims: readonly InsightClaim[]) =>
  claims.map(({ evidence = [] }) =>
    evidence.flatMap((quote) => {
      const from = quote === "" ? -1 : summary.toLowerCase().indexOf(quote.toLowerCase());

      return from === -1 ? [] : [{ from, to: from + quote.length }];
    }),
  );

export const planReading = (headline: string, summary: string, claims: readonly InsightClaim[]) => {
  const spans = spansOf(summary, claims);

  const claimsAt = (from: number, to: number) =>
    spans.flatMap((passages, claim) =>
      passages.some((passage) => from < passage.to && to > passage.from) ? [claim] : [],
    );

  const sections = [
    { pause: 0, words: draftWords(headline) },
    { pause: SECTION_PAUSE, words: draftWords(summary, claimsAt) },
    ...claims.map(({ text }, index) => ({
      pause: index === 0 ? SECTION_PAUSE : CLAIM_PAUSE,
      words: draftWords(text),
    })),
  ];

  const cost = sections.reduce(
    (sum, { pause, words }) => sum + pause + words.reduce((rest, word) => rest + word.cost, 0),
    0,
  );

  const total = cost / (1 - SETTLE_SPAN);

  let elapsed = 0;
  let id = 0;

  const timed = sections.map(({ pause, words }) => {
    elapsed += pause;

    return words.map(({ claims: supports, cost: wordCost, text }) => {
      const from = elapsed / total;

      elapsed += wordCost;
      id += 1;

      const word: ReadWord = { claims: supports, from, id: id - 1, text, to: elapsed / total };

      return word;
    });
  });

  const [headlineWords = [], summaryWords = [], ...claimWords] = timed;

  return {
    claims: claimWords,
    headline: headlineWords,
    summary: summaryWords,
    supported: spans.map((passages) => passages.length > 0),
    words: timed.flat(),
  };
};

export type ReadingPlan = ReturnType<typeof planReading>;
