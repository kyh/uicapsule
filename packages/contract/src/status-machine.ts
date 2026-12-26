/**
 * The one-way life of a stored row: every status it can have, and the statuses each may move to
 * next. Written once, then read by whatever moves the row and by whatever waits on it.
 *
 * - `before(to)`: the statuses a row may be in to move to `to`. A move's update runs only from these,
 *   so one that isn't listed can't be made, and one that lost a race writes nothing.
 * - `moving`, `isMoving(status)`: the statuses that still have somewhere to go.
 */
export const statusMachine = <const S extends string>(
  statuses: readonly S[],
  moves: Readonly<Record<S, readonly S[]>>,
) => ({
  before: (to: S) => statuses.filter((from) => moves[from].includes(to)),
  isMoving: (status: S) => moves[status].length > 0,
  moving: statuses.filter((status) => moves[status].length > 0),
});
