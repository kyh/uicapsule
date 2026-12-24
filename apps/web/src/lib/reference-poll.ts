import { inFlightBuilds } from "@repo/contract/reference/build-status";
import type { BuildStatus } from "@repo/contract/reference/build-status";
import { isSettling } from "@repo/contract/reference/reference-schema";
import type { ReferenceStatus } from "@repo/contract/reference/reference-schema";

const SETTLING_POLL_MS = 2000;

const BUILDING_POLL_MS = 10_000;

/**
 * How often a reference's page reads it again, or `false` once nothing about it is moving. A build
 * polls even though its steps stream: eve ends the stream before the build's row is settled, so the
 * read made when the stream ends can still say `building`.
 */
export const referencePollMs = (
  reference: { builds: readonly { status: BuildStatus }[]; status: ReferenceStatus } | undefined,
) => {
  if (reference === undefined) {
    return false;
  }

  if (isSettling(reference.status)) {
    return SETTLING_POLL_MS;
  }

  return inFlightBuilds(reference.builds).length > 0 ? BUILDING_POLL_MS : false;
};
