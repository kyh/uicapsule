"use client";

import Link from "next/link";
import { profilePath } from "@repo/contract/component/component-schema";
import type { ReferenceBuild, ReferenceSummary } from "@repo/contract/reference/reference-contract";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import { Button } from "@repo/ui/components/button";
import { ButtonGroup } from "@repo/ui/components/button-group";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@repo/ui/components/collapsible";
import { CopyButton } from "@repo/ui/components/copy-button";
import { toast } from "@repo/ui/components/toast";
import { cn } from "cn";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { orpc } from "#/orpc/react.tsx";
import { AgentSteps } from "./agent-steps.tsx";

/** Where a reference stands, in a few words. */
export const buildLabel = (build: ReferenceBuild | null) => {
  if (build === null) {
    return "Not built";
  }

  if (build.status === "building") {
    return "Building";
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
 * with the UICapsule agent, whose steps stream in here while it works, or copy a prompt for your
 * own; once built, open what it became. A failed agent build keeps its steps to look back on.
 */
export const ReferenceBuildActions = ({
  handle,
  reference,
}: {
  handle: string;
  reference: Pick<ReferenceSummary, "build" | "id">;
}) => {
  const invalidate = useInvalidateReferences();
  const build = useMutation(orpc.reference.build.mutationOptions({ onSettled: invalidate }));
  const current = reference.build;

  if (current?.status === "built") {
    return <BuildLinks build={current} handle={handle} />;
  }

  if (current?.status === "building") {
    return current.sessionId === null ? null : (
      <AgentSteps
        key={current.sessionId}
        referenceId={reference.id}
        sessionId={current.sessionId}
        onFinish={invalidate}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ButtonGroup>
        <Button
          size="sm"
          loading={build.isPending}
          onClick={() => {
            build.mutate({ id: reference.id });
          }}
        >
          Build with agent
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
      </ButtonGroup>
      {build.error ? <span className="text-destructive text-xs">{build.error.message}</span> : null}
      {current?.status === "failed" && current.sessionId !== null ? (
        <Collapsible>
          <CollapsibleTrigger className="text-muted-foreground hover:text-foreground text-xs underline decoration-dotted underline-offset-4 transition-colors">
            Show the agent&rsquo;s steps
          </CollapsibleTrigger>
          <CollapsibleContent>
            <AgentSteps
              className="pt-3"
              live={false}
              referenceId={reference.id}
              sessionId={current.sessionId}
            />
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </div>
  );
};
