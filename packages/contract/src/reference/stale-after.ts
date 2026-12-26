const MINUTE_MS = 60 * 1000;

/**
 * How long a reference or a build may sit in one state before it is failed as stranded: nothing
 * else ever moves it, since what would (a save's workflow run, an agent session) died.
 * Keyed on when the row entered its state, never on a timer of its own.
 *
 * - `settling`: a reference `saved` or `enriching`. Its workflow run settles it even when a step
 *   breaks, so this only catches a run that was lost. The longest live one is an import cut off at a
 *   function's longest duration on Pro, 800 seconds, on each of its three tries: an hour is past any.
 * - `queued`: a build with no session yet. Starting one takes seconds (a 20s request timeout).
 * - `building`: a build bound to a session. eve bounds no turn, so the bound is the Vercel
 *   Sandbox's longest session on Pro, 24 hours: a live build is never failed under its agent,
 *   which would lose what it publishes.
 */
export const STALE_AFTER_MS = {
  building: 24 * 60 * MINUTE_MS,
  queued: 5 * MINUTE_MS,
  settling: 60 * MINUTE_MS,
} as const;
