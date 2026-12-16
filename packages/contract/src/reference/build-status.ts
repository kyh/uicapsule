export const BUILD_STATUSES = ["queued", "building", "ready", "failed"] as const;

/**
 * A build's life: `queued` when it is asked for, `building` once an agent session is working on it,
 * then `ready` or `failed`, and it never moves back. A reference keeps every build it has had, so
 * building again starts a new one rather than resetting the last.
 */
export type BuildStatus = (typeof BUILD_STATUSES)[number];

const BUILD_TRANSITIONS: Record<BuildStatus, readonly BuildStatus[]> = {
  building: ["ready", "failed"],
  failed: [],
  queued: ["building", "failed"],
  ready: [],
};

/** The statuses a build may be in to move to `to`. */
export const buildStatusesBefore = (to: BuildStatus) =>
  BUILD_STATUSES.filter((from) => BUILD_TRANSITIONS[from].includes(to));

/** Whether a build is still under way: asked for, or being built. */
export const isInFlight = (status: BuildStatus) => status === "queued" || status === "building";

/** The builds still under way. */
export const inFlightBuilds = <T extends { status: BuildStatus }>(builds: readonly T[]) =>
  builds.filter((build) => isInFlight(build.status));

type ReferenceBuildState = "built" | "building" | "failed" | "saved";

/**
 * Where a reference stands, read from its builds: `saved` with none, `building` while any is under
 * way, `built` once any is ready, and `failed` when every one has failed.
 */
export const referenceBuildState = (builds: readonly { status: BuildStatus }[]) => {
  if (builds.length === 0) {
    return "saved" satisfies ReferenceBuildState;
  }

  if (builds.some((build) => isInFlight(build.status))) {
    return "building" satisfies ReferenceBuildState;
  }

  return builds.some((build) => build.status === "ready")
    ? ("built" satisfies ReferenceBuildState)
    : ("failed" satisfies ReferenceBuildState);
};
