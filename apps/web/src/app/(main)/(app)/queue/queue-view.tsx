"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import type { Capture, CaptureBuild } from "@repo/contract/capture/capture-contract";
import type { OwnComponent } from "@repo/contract/component/component-contract";
import { AGENT_BUILDS_PER_MONTH } from "@repo/contract/capture/capture-schema";
import { alertDialog } from "@repo/ui/components/alert-dialog";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { CopyButton } from "@repo/ui/components/copy-button";
import { Input } from "@repo/ui/components/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";

import { authClient } from "#/lib/auth-client.ts";
import { orpc } from "#/orpc/react.tsx";

const Section = ({
  action,
  children,
  title,
}: {
  action?: ReactNode;
  children: ReactNode;
  title: string;
}) => (
  <section className="flex flex-col gap-4">
    <div className="flex items-center justify-between gap-4">
      <h2 className="font-medium">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-sm">{children}</p>
);

const buildLabel = (build: CaptureBuild | null) => {
  if (build === null) {
    return "Not built";
  }

  if (build.status === "building") {
    return build.builder === "agent" ? "UICapsule agent is building" : "Your agent is building";
  }

  if (build.status === "failed") {
    return `Failed: ${build.error}`;
  }

  return { built: "Built", declined: "Declined", queued: "Queued" }[build.status];
};

const useInvalidate = () => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.capture.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.component.key() }),
    ]);
  };
};

const ClaimUsername = ({ onClaimed }: { onClaimed: () => void }) => {
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const claim = async () => {
    setPending(true);
    const result = await authClient.updateUser({ username });
    setPending(false);

    if (result.error) {
      setError(result.error.message ?? "That username isn't available.");

      return;
    }

    onClaimed();
  };

  return (
    <form
      className="flex flex-col gap-3 rounded-lg border p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void claim();
      }}
    >
      <p className="text-sm">
        Pick a username before building. Your components live at{" "}
        <code>/u/{username === "" ? "username" : username}</code>.
      </p>
      <div className="flex gap-2">
        <Input
          aria-label="Username"
          autoComplete="username"
          placeholder="username"
          value={username}
          onChange={(event) => {
            setUsername(event.currentTarget.value.toLowerCase());
          }}
        />
        <Button type="submit" loading={pending} disabled={username === ""}>
          Claim
        </Button>
      </div>
      {error === null ? null : <p className="text-destructive text-xs">{error}</p>}
    </form>
  );
};

const CaptureRow = ({ capture, canBuild }: { capture: Capture; canBuild: boolean }) => {
  const invalidate = useInvalidate();
  const build = useMutation(orpc.capture.build.mutationOptions({ onSettled: invalidate }));
  const remove = useMutation(orpc.capture.remove.mutationOptions({ onSettled: invalidate }));
  const image = capture.files.find((file) => file.contentType.startsWith("image/"));
  const status = capture.build?.status;
  const buildable = status === undefined || status === "failed";

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="bg-muted aspect-video w-full shrink-0 overflow-hidden rounded-md sm:w-32">
        {image ? (
          <Image
            alt=""
            className="size-full object-cover"
            height={180}
            src={image.url}
            unoptimized
            width={320}
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate font-medium">{capture.name}</span>
        <span className="text-muted-foreground truncate text-xs">
          {buildLabel(capture.build)}
          {capture.source ? ` · ${new URL(capture.source.url).hostname}` : ""}
        </span>
        {build.error ? (
          <span className="text-destructive text-xs">{build.error.message}</span>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {capture.build?.status === "built" && capture.build.component ? (
          <Button
            size="sm"
            variant="outline"
            nativeButton={false}
            render={<Link href="#components" />}
          >
            View component
          </Button>
        ) : null}
        {buildable ? (
          <>
            <Button
              size="sm"
              disabled={!canBuild}
              loading={build.isPending}
              onClick={() => {
                build.mutate({ id: capture.id });
              }}
            >
              Build with UICapsule
            </Button>
            <CopyButton
              size="sm"
              variant="outline"
              label="Copy prompt for your agent"
              value={`Build my UICapsule capture ${capture.id}`}
            >
              Your agent
            </CopyButton>
          </>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          loading={remove.isPending}
          disabled={status === "building"}
          onClick={() => {
            alertDialog.open(`Delete ${capture.name}?`, {
              action: {
                label: "Delete",
                onClick: () => {
                  remove.mutate({ id: capture.id });
                },
              },
              description: "Its files go too. This can't be undone.",
            });
          }}
        >
          Delete
        </Button>
      </div>
    </li>
  );
};

const SUBMISSION_BADGES = {
  featured: <Badge>Featured</Badge>,
  on_review: <Badge variant="secondary">In review</Badge>,
  rejected: <Badge variant="outline">Not featured</Badge>,
};

const ComponentRow = ({ component }: { component: OwnComponent }) => {
  const invalidate = useInvalidate();

  const visibility = useMutation(
    orpc.component.setVisibility.mutationOptions({ onSettled: invalidate }),
  );

  const submit = useMutation(orpc.component.submit.mutationOptions({ onSettled: invalidate }));

  const unpublish = useMutation(
    orpc.component.unpublish.mutationOptions({ onSettled: invalidate }),
  );

  const error = visibility.error ?? submit.error ?? unpublish.error;
  const isPublic = component.visibility === "public";

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-medium">{component.name}</span>
          <Badge variant="outline">{isPublic ? "Public" : "Private"}</Badge>
          {component.submission ? SUBMISSION_BADGES[component.submission.status] : null}
        </span>
        <span className="text-muted-foreground truncate font-mono text-xs">{component.path}</span>
        {component.submission?.status === "rejected" &&
        component.submission.feedback !== null &&
        component.submission.feedback !== "" ? (
          <span className="text-muted-foreground text-xs">{component.submission.feedback}</span>
        ) : null}
        {error ? <span className="text-destructive text-xs">{error.message}</span> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={<Link href={component.previewUrl} rel="noreferrer" target="_blank" />}
        >
          Preview
        </Button>
        {isPublic ? (
          <Button
            size="sm"
            variant="outline"
            nativeButton={false}
            render={<Link href={component.path} />}
          >
            Page
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          loading={visibility.isPending}
          onClick={() => {
            visibility.mutate({
              slug: component.slug,
              visibility: isPublic ? "private" : "public",
            });
          }}
        >
          {isPublic ? "Make private" : "Make public"}
        </Button>
        {isPublic && component.submission === null ? (
          <Button
            size="sm"
            loading={submit.isPending}
            onClick={() => {
              submit.mutate({ slug: component.slug });
            }}
          >
            Submit to gallery
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          loading={unpublish.isPending}
          onClick={() => {
            alertDialog.open(`Unpublish ${component.name}?`, {
              action: {
                label: "Unpublish",
                onClick: () => {
                  unpublish.mutate({ slug: component.slug });
                },
              },
              description:
                "Its page, preview link and every build are deleted, and it leaves the gallery. This can't be undone.",
            });
          }}
        >
          Unpublish
        </Button>
      </div>
    </li>
  );
};

const listClassName = "divide-y rounded-lg border";

const Queue = ({ hasUsername, onClaimed }: { hasUsername: boolean; onClaimed: () => void }) => {
  const captures = useQuery(orpc.capture.list.queryOptions());
  const components = useQuery(orpc.component.list.queryOptions());

  return (
    <>
      {hasUsername ? null : <ClaimUsername onClaimed={onClaimed} />}
      <Section
        title="Captures"
        action={
          <Button
            size="sm"
            variant="outline"
            nativeButton={false}
            render={<Link href="/request" />}
          >
            New capture
          </Button>
        }
      >
        <p className="text-muted-foreground text-xs">
          The UICapsule agent builds {AGENT_BUILDS_PER_MONTH} captures a month into your account.
          Build the rest with your own agent over{" "}
          <Link className="underline" href="/install/mcp">
            MCP
          </Link>
          .
        </p>
        {captures.data?.length === 0 ? (
          <Empty>
            Nothing captured yet. Use the{" "}
            <Link className="underline" href="/install/extension">
              extension
            </Link>{" "}
            on any page, or add one here.
          </Empty>
        ) : (
          <ul className={listClassName}>
            {captures.data?.map((capture) => (
              <CaptureRow key={capture.id} capture={capture} canBuild={hasUsername} />
            ))}
          </ul>
        )}
      </Section>
      <Section title="Components">
        <div id="components" />
        {components.data?.length === 0 ? (
          <Empty>
            No components yet. Build a capture and it lands here, private until you share it.
          </Empty>
        ) : (
          <ul className={listClassName}>
            {components.data?.map((component) => (
              <ComponentRow key={component.slug} component={component} />
            ))}
          </ul>
        )}
      </Section>
    </>
  );
};

export const QueueView = () => {
  const { data: session, isPending, refetch } = authClient.useSession();

  if (isPending) {
    return <div className="bg-muted h-40 animate-pulse rounded-lg" />;
  }

  if (!session) {
    return (
      <Empty>
        <Link className="underline" href="/auth/login">
          Sign in
        </Link>{" "}
        to see your captures and components.
      </Empty>
    );
  }

  const { username } = session.user;

  return (
    <Queue
      hasUsername={username !== undefined && username !== null && username !== ""}
      onClaimed={() => {
        void refetch();
      }}
    />
  );
};
