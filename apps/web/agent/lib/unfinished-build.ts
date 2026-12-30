import type { SessionOutcome, TurnOutcome } from "eve/events";

/**
 * Why a reference build is failed when its session's turn settles with the build still `building`.
 * A reference session gets one message, so whatever way its turn ended, nothing will finish the
 * build after it: a turn that completed without `publish-component`, `report-pull-request` or
 * `report-build` is as stranded as one that failed. eve's own error stays in the log, not on the
 * build, since it can carry request content.
 */
export const turnEndedError = (outcome: TurnOutcome) => {
  if (outcome === "completed") {
    return "The agent stopped without publishing the build or saying why it failed.";
  }

  if (outcome === "cancelled") {
    return "The agent was stopped before the build finished.";
  }

  return "The agent failed before the build finished. Try again.";
};

/** Why a reference build is failed when its session ends with the build still `building`. */
export const sessionEndedError = (outcome: SessionOutcome) =>
  outcome === "failed"
    ? "The agent failed before the build finished. Try again."
    : "The agent's session ended before the build finished.";
