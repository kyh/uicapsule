"use client";

import Link from "next/link";
import { profilePath } from "@repo/contract/component/component-schema";
import type { ReferenceBuild, ReferenceSummary } from "@repo/contract/reference/reference-contract";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import { Button } from "@repo/ui/components/button";
import { CopyButton } from "@repo/ui/components/copy-button";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { orpc } from "#/orpc/react.tsx";

/** Where a reference stands, in a few words. */
export const buildLabel = (build: ReferenceBuild | null) => {
  if (build === null) {
    return "Not built";
  }

  if (build.status === "building") {
    return build.builder === "agent" ? "UICapsule agent is building" : "Your agent is building";
  }

  if (build.status === "failed") {
    return `Failed: ${build.error}`;
  }

  return build.target === "repository" ? "Pull request open" : "Built";
};

/** Refreshes every reference and component query after one changes. */
export const useInvalidateReferences = () => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.reference.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.component.key() }),
    ]);
  };
};

const buildPrompt = (id: string) => `Build my UICapsule reference ${referenceSlug(id)}`;

/**
 * A reference's way to become a component, where a component's install command would be: build it
 * with the UICapsule agent or hand a prompt to your own, and once built, open what it became.
 */
export const ReferenceBuildActions = ({
  admin,
  handle,
  onViewComponent,
  reference,
  size = "sm",
}: {
  admin: boolean;
  handle: string;
  /** Runs before the profile scrolls to the component, so a filter hiding it can be dropped. */
  onViewComponent?: () => void;
  reference: Pick<ReferenceSummary, "build" | "id">;
  size?: "sm" | "default";
}) => {
  const invalidate = useInvalidateReferences();
  const build = useMutation(orpc.reference.build.mutationOptions({ onSettled: invalidate }));
  const status = reference.build?.status;
  const buildable = status === undefined || status === "failed";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {reference.build?.status === "built" && reference.build.pullRequestUrl !== null ? (
          <Button
            size={size}
            variant="outline"
            nativeButton={false}
            render={<Link href={reference.build.pullRequestUrl} rel="noreferrer" target="_blank" />}
          >
            View pull request
          </Button>
        ) : null}
        {reference.build?.status === "built" && reference.build.component ? (
          <Button
            size={size}
            variant="outline"
            nativeButton={false}
            render={
              <Link
                href={`${profilePath(handle)}#${reference.build.component.slug}`}
                onClick={onViewComponent}
              />
            }
          >
            View component
          </Button>
        ) : null}
        {buildable ? (
          <>
            <Button
              size={size}
              loading={build.isPending}
              onClick={() => {
                build.mutate({ id: reference.id });
              }}
            >
              {admin ? "Build into a pull request" : "Build with UICapsule"}
            </Button>
            <CopyButton
              size={size}
              variant="outline"
              label="Copy prompt for your agent"
              value={buildPrompt(reference.id)}
            >
              Your agent
            </CopyButton>
          </>
        ) : null}
      </div>
      {build.error ? <span className="text-destructive text-xs">{build.error.message}</span> : null}
    </div>
  );
};
