"use client";

import Link from "next/link";
import { profilePath } from "@repo/contract/build/build-schema";
import { referenceBuildState } from "@repo/contract/build/build-status";
import type { ReferenceBuild, ReferenceSummary } from "@repo/contract/reference/reference-contract";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import { Button } from "@repo/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@repo/ui/components/collapsible";
import { CopyStateIcon, useCopyToClipboard } from "@repo/ui/components/copy-button";
import { toast } from "@repo/ui/components/toast";
import { cn } from "cn";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { orpc } from "#/orpc/react.tsx";
import { AgentSteps } from "./agent-steps.tsx";

type ReadyBuild = Extract<ReferenceBuild, { status: "ready" }>;

const isReady = (build: ReferenceBuild): build is ReadyBuild => build.status === "ready";

const buildOutcome = (build: ReferenceBuild) => {
  if (build.status === "queued") {
    return "Starting";
  }

  if (build.status === "building") {
    return "Building";
  }

  if (build.status === "failed") {
    return `Failed: ${build.error}`;
  }

  return build.target === "repository" ? "Pull request open" : "Built";
};

/** Where a reference stands across its builds, in a few words, or `null` before its first. */
export const buildLabel = (builds: readonly ReferenceBuild[]) => {
  const state = referenceBuildState(builds);
  const [latest] = builds;

  if (state === "saved" || latest === undefined) {
    return null;
  }

  if (state === "building") {
    return "Building";
  }

  if (state === "failed") {
    return buildOutcome(latest);
  }

  const ready = builds.filter(isReady);

  return ready.length > 1 ? `Built ${ready.length} times` : buildOutcome(ready[0] ?? latest);
};

/** Refreshes every reference and component query after one changes. */
export const useInvalidateReferences = () => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.reference.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.build.key() }),
    ]);
  };
};

const buildPrompt = (id: string, own: boolean) =>
  `Build ${own ? "my" : "the"} UICapsule reference ${referenceSlug(id)}`;

const pullNumber = (url: string) => url.split("/").at(-1);

/** What one or more ready builds became: their pull requests, or their components on the profile. */
export const BuildLinks = ({
  builds,
  className,
  handle,
}: {
  builds: readonly ReferenceBuild[];
  className?: string;
  handle: string;
}) => {
  const ready = builds
    .filter(isReady)
    .filter((build) => build.pullRequestUrl !== null || build.published !== null);

  const many = ready.length > 1;

  if (ready.length === 0) {
    return null;
  }

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {ready.map((build) =>
        build.pullRequestUrl === null ? null : (
          <Button
            key={`${build.id}-pr`}
            size="sm"
            variant="outline"
            nativeButton={false}
            render={<Link href={build.pullRequestUrl} rel="noreferrer" target="_blank" />}
          >
            {many ? `Pull request #${pullNumber(build.pullRequestUrl)}` : "View pull request"}
          </Button>
        ),
      )}
      {ready.map((build) =>
        build.published ? (
          <Button
            key={`${build.id}-component`}
            size="sm"
            variant="outline"
            nativeButton={false}
            render={<Link href={`${profilePath(handle)}#${build.published.slug}`} />}
          >
            {many ? build.published.name : "View component"}
          </Button>
        ) : null,
      )}
    </div>
  );
};

const startedAt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

const BuildItem = ({
  build,
  handle,
  onFinish,
  referenceId,
}: {
  build: ReferenceBuild;
  handle: string;
  onFinish: () => Promise<void>;
  referenceId: string;
}) => {
  if (build.status === "building") {
    return (
      <AgentSteps
        key={build.sessionId}
        referenceId={referenceId}
        sessionId={build.sessionId}
        onFinish={onFinish}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground text-xs">
        {buildOutcome(build)} · {startedAt.format(build.createdAt)}
      </p>
      {build.status === "ready" ? <BuildLinks builds={[build]} handle={handle} /> : null}
      {build.status === "failed" && build.sessionId !== null ? (
        <Collapsible>
          <CollapsibleTrigger className="text-muted-foreground hover:text-foreground text-xs underline decoration-dotted underline-offset-4 transition-colors">
            Show the agent&rsquo;s steps
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="pt-3">
              <AgentSteps live={false} referenceId={referenceId} sessionId={build.sessionId} />
            </div>
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </div>
  );
};

/** Copies a prompt that has the visitor's own agent build a reference, theirs or a public one. */
export const OwnAgentButton = ({ id, own = true }: { id: string; own?: boolean }) => {
  const { copy, isCopied } = useCopyToClipboard({
    onCopy: () => {
      toast.success("Copied prompt", { description: "Paste it into your agent." });
    },
    onError: () => {
      toast.error("Failed to copy prompt to clipboard.");
    },
    value: buildPrompt(id, own),
  });

  return (
    <Button
      size="sm"
      variant="outline"
      aria-label={isCopied ? "Copied" : "Build with your agent (copies a prompt)"}
      onClick={() => {
        void copy();
      }}
    >
      Build with your agent
      <span data-icon="inline-end" className="inline-flex">
        <CopyStateIcon copied={isCopied} size="sm" />
      </span>
    </Button>
  );
};

/**
 * A reference's ways to become a component, where a component's install command would be: build it
 * with the UICapsule agent or copy a prompt for your own, as many times as you like. Below, every
 * build it has had, newest first: one under way streams its steps, a ready one opens what it
 * became, and a failed one keeps its steps to look back on.
 */
export const ReferenceBuildActions = ({
  handle,
  reference,
}: {
  handle: string;
  reference: Pick<ReferenceSummary, "builds" | "id">;
}) => {
  const invalidate = useInvalidateReferences();
  const build = useMutation(orpc.reference.build.mutationOptions({ onSettled: invalidate }));
  const { builds } = reference;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            loading={build.isPending}
            onClick={() => {
              build.mutate({ id: reference.id });
            }}
          >
            Build with UIC agent
          </Button>
          <OwnAgentButton id={reference.id} />
        </div>
        {build.error ? (
          <span className="text-destructive text-xs">{build.error.message}</span>
        ) : null}
      </div>
      {builds.length === 0 ? null : (
        <ol className="flex flex-col gap-4">
          {builds.map((item) => (
            <li key={item.id}>
              <BuildItem
                build={item}
                handle={handle}
                onFinish={invalidate}
                referenceId={reference.id}
              />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};
