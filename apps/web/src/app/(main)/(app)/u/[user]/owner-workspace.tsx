"use client";

import { useState } from "react";
import type { ReactElement, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Reference } from "@repo/contract/reference/reference-contract";
import type { OwnComponent } from "@repo/contract/component/component-contract";
import {
  AGENT_BUILDS_PER_MONTH,
  referenceSlug,
  splitTags,
} from "@repo/contract/reference/reference-schema";
import { matchReferences, tagCounts } from "@repo/contract/reference/reference-search";
import { alertDialog } from "@repo/ui/components/alert-dialog";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { Tabs, TabsContent, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { useMutation, useQuery } from "@tanstack/react-query";
import Image from "next/image";

import {
  ReferenceBuildActions,
  buildLabel,
  useInvalidateReferences,
} from "#/components/reference-build.tsx";
import { WireframeLoader } from "#/components/wireframe-loader.tsx";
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

const TagEditor = ({ onDone, reference }: { onDone: () => void; reference: Reference }) => {
  const invalidate = useInvalidateReferences();
  const [value, setValue] = useState(reference.tags.join(", "));

  const update = useMutation(
    orpc.reference.update.mutationOptions({
      onSettled: invalidate,
      onSuccess: onDone,
    }),
  );

  const save = () => {
    update.mutate({ id: reference.id, tags: splitTags(value) });
  };

  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="flex gap-2">
        <Input
          aria-label={`Tags for ${reference.name}`}
          autoFocus
          className="h-7 text-xs"
          placeholder="hover, onboarding, picker"
          value={value}
          onChange={(event) => {
            setValue(event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              onDone();
            }
          }}
        />
        <Button size="sm" type="submit" loading={update.isPending}>
          Save
        </Button>
      </div>
      {update.error ? (
        <span className="text-destructive text-xs">{update.error.message}</span>
      ) : null}
    </form>
  );
};

const ReferenceRow = ({
  admin,
  handle,
  reference,
}: {
  admin: boolean;
  handle: string;
  reference: Reference;
}) => {
  const invalidate = useInvalidateReferences();
  const remove = useMutation(orpc.reference.remove.mutationOptions({ onSettled: invalidate }));
  const image = reference.files.find((file) => file.contentType.startsWith("image/"));
  const status = reference.build?.status;
  const [editingTags, setEditingTags] = useState(false);
  const href = `/ui/${referenceSlug(reference.id)}` as const;

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <Link
        aria-hidden
        tabIndex={-1}
        href={href}
        className="bg-muted aspect-video w-full shrink-0 overflow-hidden rounded-md sm:w-32"
      >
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
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link href={href} className="truncate font-medium underline-offset-2 hover:underline">
          {reference.name}
        </Link>
        <span className="text-muted-foreground truncate text-xs">
          {buildLabel(reference.build)}
          {reference.source ? ` · ${new URL(reference.source.url).hostname}` : ""}
          {reference.author === null || reference.author.name === ""
            ? ""
            : ` · by ${reference.author.name}`}
        </span>
        {editingTags ? (
          <TagEditor
            reference={reference}
            onDone={() => {
              setEditingTags(false);
            }}
          />
        ) : (
          <span className="flex flex-wrap items-center gap-1">
            {reference.tags.map((tag) => (
              <Badge key={tag} variant="secondary">
                {tag}
              </Badge>
            ))}
            <button
              className="text-muted-foreground hover:text-foreground text-xs underline-offset-2 hover:underline"
              type="button"
              onClick={() => {
                setEditingTags(true);
              }}
            >
              {reference.tags.length === 0 ? "Add tags" : "Edit tags"}
            </button>
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <ReferenceBuildActions admin={admin} handle={handle} reference={reference} />
        <Button
          size="sm"
          variant="ghost"
          loading={remove.isPending}
          disabled={status === "building"}
          onClick={() => {
            alertDialog.open(`Delete ${reference.name}?`, {
              action: {
                label: "Delete",
                onClick: () => {
                  remove.mutate({ id: reference.id });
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
  const invalidate = useInvalidateReferences();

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

const ReferencesPanel = ({ handle }: { handle: string }) => {
  const references = useQuery(orpc.reference.list.queryOptions());
  const { data: session } = authClient.useSession();
  const admin = session?.user.role === "admin";
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const all = references.data ?? [];
  const tags = tagCounts(all);

  const shown = matchReferences(all, {
    limit: all.length,
    query,
    tags: tag === null ? [] : [tag],
  }).references;

  return (
    <Section
      title="References"
      action={
        <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/request" />}>
          New reference
        </Button>
      }
    >
      {admin ? (
        <p className="text-muted-foreground text-xs">
          As the admin, the UICapsule agent builds your references into pull requests on the repo,
          with no monthly limit. Only you see them.
        </p>
      ) : (
        <p className="text-muted-foreground text-xs">
          The UICapsule agent builds {AGENT_BUILDS_PER_MONTH} references a month into your account.
          Build the rest with your own agent over{" "}
          <Link className="underline" href="/install/mcp">
            MCP
          </Link>
          . Only you see them.
        </p>
      )}
      {references.isPending ? <WireframeLoader className="h-17.5" /> : null}
      {all.length > 0 ? (
        <div className="flex flex-col gap-2">
          <Input
            aria-label="Search your references"
            placeholder="Search by name, tag, note, author or site"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
            }}
          />
          {tags.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {tags.map((entry) => (
                <Button
                  key={entry.tag}
                  aria-pressed={tag === entry.tag}
                  size="xs"
                  variant={tag === entry.tag ? "default" : "outline"}
                  onClick={() => {
                    setTag((current) => (current === entry.tag ? null : entry.tag));
                  }}
                >
                  {entry.tag} <span className="opacity-60">{entry.count}</span>
                </Button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      {references.data?.length === 0 ? (
        <Empty>
          No references yet. Use the{" "}
          <Link className="underline" href="/install/extension">
            extension
          </Link>{" "}
          on any page, or add one here.
        </Empty>
      ) : null}
      {shown.length === 0 && all.length > 0 ? (
        <Empty>Nothing matches. Try other words or another tag.</Empty>
      ) : null}
      {shown.length > 0 ? (
        <ul className={listClassName}>
          {shown.map((reference) => (
            <ReferenceRow key={reference.id} admin={admin} handle={handle} reference={reference} />
          ))}
        </ul>
      ) : null}
    </Section>
  );
};

const ComponentsPanel = () => {
  const components = useQuery(orpc.component.list.queryOptions());

  if (components.isPending) {
    return (
      <Section title="Components">
        <WireframeLoader className="h-17.5" />
      </Section>
    );
  }

  return (
    <Section title="Components">
      {components.data?.length === 0 ? (
        <Empty>
          No components yet. Build a reference and it lands here, private until you share it.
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
  const tab = useSearchParams().get("tab") === "references" ? "references" : "components";

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        router.replace(value === "references" ? `${pathname}?tab=references` : pathname, {
          scroll: false,
        });
      }}
      className="flex flex-col gap-6"
    >
      <TabsList aria-label="Show" className="w-fit">
        <TabsIndicator />
        <TabsTrigger value="components">Components</TabsTrigger>
        <TabsTrigger value="references">References</TabsTrigger>
      </TabsList>
      <TabsContent value="components">
        <ComponentsPanel />
      </TabsContent>
      <TabsContent value="references">
        <ReferencesPanel handle={handle} />
      </TabsContent>
    </Tabs>
  );
};

/**
 * The profile as its owner sees it: every component, private ones included, and their references.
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
