"use client";

import Link from "next/link";
import { profilePath } from "@repo/contract/component/component-schema";
import type { ReferenceBuild, ReferenceSummary } from "@repo/contract/reference/reference-contract";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import { Button } from "@repo/ui/components/button";
import { CopyButton } from "@repo/ui/components/copy-button";
import { toast } from "@repo/ui/components/toast";
import { cn } from "cn";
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

/** What a built reference became: its pull request, or its component on the profile. */
export const BuildLinks = ({
  build,
  className,
  handle,
}: {
  build: ReferenceBuild | null;
  className?: string;
  handle: string;
}) => {
  if (build?.status !== "built" || (build.pullRequestUrl === null && build.component === null)) {
    return null;
  }

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {build.pullRequestUrl === null ? null : (
        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={<Link href={build.pullRequestUrl} rel="noreferrer" target="_blank" />}
        >
          View pull request
        </Button>
      )}
      {build.component ? (
        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={<Link href={`${profilePath(handle)}#${build.component.slug}`} />}
        >
          View component
        </Button>
      ) : null}
    </div>
  );
};

/**
 * A reference's way to become a component, where a component's install command would be: build it
 * with the UICapsule agent or copy a prompt for your own, and once built, open what it became.
 */
export const ReferenceBuildActions = ({
  admin,
  handle,
  reference,
}: {
  admin: boolean;
  handle: string;
  reference: Pick<ReferenceSummary, "build" | "id">;
}) => {
  const invalidate = useInvalidateReferences();
  const build = useMutation(orpc.reference.build.mutationOptions({ onSettled: invalidate }));

  if (reference.build?.status === "built") {
    return <BuildLinks build={reference.build} handle={handle} />;
  }

  return (
    <div className="flex flex-col gap-2">
      {reference.build?.status === "building" ? null : (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            loading={build.isPending}
            onClick={() => {
              build.mutate({ id: reference.id });
            }}
          >
            {admin ? "Build into a pull request" : "Build with UICapsule"}
          </Button>
          <CopyButton
            size="sm"
            variant="outline"
            label="Copy prompt for your agent"
            value={buildPrompt(reference.id)}
            onCopy={() => {
              toast.success("Copied prompt", { description: "Paste it into your agent." });
            }}
            onError={() => {
              toast.error("Failed to copy prompt to clipboard.");
            }}
          >
            Copy prompt
          </CopyButton>
        </div>
      )}
      {build.error ? <span className="text-destructive text-xs">{build.error.message}</span> : null}
    </div>
  );
};
