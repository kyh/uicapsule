import { inFlightBuilds } from "@repo/contract/reference/build-status";
import type { BuildStatus } from "@repo/contract/reference/build-status";
import { isSettling } from "@repo/contract/reference/reference-schema";
import type { ReferenceStatus } from "@repo/contract/reference/reference-schema";

const SETTLING_POLL_MS = 2000;

const BUILDING_POLL_MS = 10_000;

interface Polled {
  builds: readonly { status: BuildStatus }[];
  status: ReferenceStatus;
}

/**
 * How often a reference's page reads it again, or `false` once nothing about it is moving. A build
 * polls even though its steps stream: eve ends the stream before the build's row is settled, so the
 * read made when the stream ends can still say `building`.
 */
export const referencePollMs = (reference: Polled | undefined) => {
  if (reference === undefined) {
    return false;
  }

  if (isSettling(reference.status)) {
    return SETTLING_POLL_MS;
  }

  return inFlightBuilds(reference.builds).length > 0 ? BUILDING_POLL_MS : false;
};

/** How often a list of references reads them again: as often as the one that needs it most. */
export const referencesPollMs = (references: readonly Polled[] = []) => {
  const waits = references.flatMap((reference) => {
    const wait = referencePollMs(reference);

    return wait === false ? [] : [wait];
  });

  return waits.length === 0 ? false : Math.min(...waits);
};
