"use client";

import type { ReactElement, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { profilePath } from "@repo/contract/component/component-schema";
import type { Idea, IdeaBuild } from "@repo/contract/idea/idea-contract";
import type { OwnComponent } from "@repo/contract/component/component-contract";
import { AGENT_BUILDS_PER_MONTH } from "@repo/contract/idea/idea-schema";
import { alertDialog } from "@repo/ui/components/alert-dialog";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { CopyButton } from "@repo/ui/components/copy-button";
import { Tabs, TabsContent, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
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

const buildLabel = (build: IdeaBuild | null) => {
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

const useInvalidate = () => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.idea.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.component.key() }),
    ]);
  };
};

const IdeaRow = ({ admin, handle, idea }: { admin: boolean; handle: string; idea: Idea }) => {
  const invalidate = useInvalidate();
  const build = useMutation(orpc.idea.build.mutationOptions({ onSettled: invalidate }));
  const remove = useMutation(orpc.idea.remove.mutationOptions({ onSettled: invalidate }));
  const image = idea.files.find((file) => file.contentType.startsWith("image/"));
  const status = idea.build?.status;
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
        <span className="truncate font-medium">{idea.name}</span>
        <span className="text-muted-foreground truncate text-xs">
          {buildLabel(idea.build)}
          {idea.source ? ` · ${new URL(idea.source.url).hostname}` : ""}
        </span>
        {build.error ? (
          <span className="text-destructive text-xs">{build.error.message}</span>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {idea.build?.status === "built" && idea.build.pullRequestUrl !== null ? (
          <Button
            size="sm"
            variant="outline"
            nativeButton={false}
            render={<Link href={idea.build.pullRequestUrl} rel="noreferrer" target="_blank" />}
          >
            View pull request
          </Button>
        ) : null}
        {idea.build?.status === "built" && idea.build.component ? (
          <Button
            size="sm"
            variant="outline"
            nativeButton={false}
            render={<Link href={profilePath(handle)} scroll={false} />}
          >
            View component
          </Button>
        ) : null}
        {buildable ? (
          <>
            <Button
              size="sm"
              loading={build.isPending}
              onClick={() => {
                build.mutate({ id: idea.id });
              }}
            >
              {admin ? "Build into a pull request" : "Build with UICapsule"}
            </Button>
            <CopyButton
              size="sm"
              variant="outline"
              label="Copy prompt for your agent"
              value={`Build my UICapsule idea ${idea.id}`}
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
            alertDialog.open(`Delete ${idea.name}?`, {
              action: {
                label: "Delete",
                onClick: () => {
                  remove.mutate({ id: idea.id });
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

const ComponentRow = ({ component }: { component: OwnComponent }) => {
  const invalidate = useInvalidate();

  const visibility = useMutation(
    orpc.component.setVisibility.mutationOptions({ onSettled: invalidate }),
  );

  const unpublish = useMutation(
    orpc.component.unpublish.mutationOptions({ onSettled: invalidate }),
  );

  const error = visibility.error ?? unpublish.error;
  const isPublic = component.visibility === "public";

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-medium">{component.name}</span>
          <Badge variant="outline">{isPublic ? "Public" : "Private"}</Badge>
        </span>
        <span className="text-muted-foreground truncate font-mono text-xs">{component.path}</span>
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
                "Its page, preview link and every build are deleted. This can't be undone.",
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

const IdeasPanel = ({ handle }: { handle: string }) => {
  const ideas = useQuery(orpc.idea.list.queryOptions());
  const { data: session } = authClient.useSession();
  const admin = session?.user.role === "admin";

  return (
    <Section
      title="Ideas"
      action={
        <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/request" />}>
          New idea
        </Button>
      }
    >
      {admin ? (
        <p className="text-muted-foreground text-xs">
          As the admin, the UICapsule agent builds your ideas into pull requests on the repo, with
          no monthly limit. Only you see them.
        </p>
      ) : (
        <p className="text-muted-foreground text-xs">
          The UICapsule agent builds {AGENT_BUILDS_PER_MONTH} ideas a month into your account. Build
          the rest with your own agent over{" "}
          <Link className="underline" href="/install/mcp">
            MCP
          </Link>
          . Only you see them.
        </p>
      )}
      {ideas.data?.length === 0 ? (
        <Empty>
          No ideas yet. Use the{" "}
          <Link className="underline" href="/install/extension">
            extension
          </Link>{" "}
          on any page, or add one here.
        </Empty>
      ) : (
        <ul className={listClassName}>
          {ideas.data?.map((idea) => (
            <IdeaRow key={idea.id} admin={admin} handle={handle} idea={idea} />
          ))}
        </ul>
      )}
    </Section>
  );
};

const ComponentsPanel = () => {
  const components = useQuery(orpc.component.list.queryOptions());

  return (
    <Section title="Components">
      {components.data?.length === 0 ? (
        <Empty>
          No components yet. Build an idea and it lands here, private until you share it.
        </Empty>
      ) : (
        <ul className={listClassName}>
          {components.data?.map((component) => (
            <ComponentRow key={component.slug} component={component} />
          ))}
        </ul>
      )}
    </Section>
  );
};

const OwnerTabs = ({ handle }: { handle: string }) => {
  const router = useRouter();
  const pathname = usePathname();
  const tab = useSearchParams().get("tab") === "ideas" ? "ideas" : "components";

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        router.replace(value === "ideas" ? `${pathname}?tab=ideas` : pathname, { scroll: false });
      }}
      className="flex flex-col gap-6"
    >
      <TabsList aria-label="Show" className="w-fit">
        <TabsIndicator />
        <TabsTrigger value="components">Components</TabsTrigger>
        <TabsTrigger value="ideas">Ideas</TabsTrigger>
      </TabsList>
      <TabsContent value="components">
        <ComponentsPanel />
      </TabsContent>
      <TabsContent value="ideas">
        <IdeasPanel handle={handle} />
      </TabsContent>
    </Tabs>
  );
};

/**
 * The profile as its owner sees it: every component, private ones included, and their ideas.
 * Anyone else gets `children`, the public list the server rendered.
 */
export const OwnerWorkspace = ({
  children,
  handle,
}: {
  children: ReactElement;
  handle: string;
}) => {
  const { data: session } = authClient.useSession();

  if (session?.user.username !== handle) {
    return children;
  }

  return <OwnerTabs handle={handle} />;
};
