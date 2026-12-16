const MINUTE_MS = 60 * 1000;

/**
 * How long a reference or a build may sit in one state before it is failed as stranded: nothing
 * else ever moves it, since the step that would (a save's background step, an agent session) died.
 * Keyed on when the row entered its state, never on a timer of its own.
 *
 * - `settling`: a reference `saved` or `enriching`. Its background step starts in the request that
 *   saved it and is bound by that function's duration, so ten minutes is long past any live one.
 * - `queued`: a build with no session yet. Starting one takes seconds (a 20s request timeout).
 * - `building`: a build bound to a session. eve bounds no turn, so the bound is the Vercel
 *   Sandbox's longest session on Pro, 24 hours: a live build is never failed under its agent,
 *   which would lose what it publishes.
 */
export const STALE_AFTER_MS = {
  building: 24 * 60 * MINUTE_MS,
  queued: 5 * MINUTE_MS,
  settling: 10 * MINUTE_MS,
} as const;
