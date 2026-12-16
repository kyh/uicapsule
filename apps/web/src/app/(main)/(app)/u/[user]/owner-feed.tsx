"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { EllipsisIcon } from "lucide-react";
import { inFlightBuilds } from "@repo/contract/reference/build-status";
import type { OwnComponent } from "@repo/contract/component/component-contract";
import type { ReferenceSummary } from "@repo/contract/reference/reference-contract";
import { isSettling, referenceSlug, splitTags } from "@repo/contract/reference/reference-schema";
import { matchReferences, tagCounts } from "@repo/contract/reference/reference-search";
import { alertDialog } from "@repo/ui/components/alert-dialog";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Input } from "@repo/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";

import { BuildLinks, buildLabel, useInvalidateReferences } from "#/components/reference-build.tsx";
import { orpc } from "#/orpc/react.tsx";

import { ComponentCard, ReferenceCard } from "./feed-card.tsx";
import { FeedLayout } from "./feed-layout.tsx";
import { feedItems } from "./feed.ts";

const SETTLING_POLL_MS = 3000;

const CardMenu = ({
  children,
  name,
  pending,
}: {
  children: ReactNode;
  name: string;
  pending: boolean;
}) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button
          aria-label={`Actions for ${name}`}
          className="relative z-1"
          loading={pending}
          size="icon-xs"
          variant="ghost"
        />
      }
    >
      <EllipsisIcon />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-40">
      {children}
    </DropdownMenuContent>
  </DropdownMenu>
);

const CardError = ({ error }: { error: Error | null }) =>
  error ? <p className="text-destructive text-xs">{error.message}</p> : null;

const TagEditor = ({ onDone, reference }: { onDone: () => void; reference: ReferenceSummary }) => {
  const invalidate = useInvalidateReferences();
  const [value, setValue] = useState(reference.tags.join(", "));

  const update = useMutation(
    orpc.reference.update.mutationOptions({
      onSettled: invalidate,
      onSuccess: onDone,
    }),
  );

  return (
    <form
      className="relative z-1 flex flex-col gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        update.mutate({ id: reference.id, tags: splitTags(value) });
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
      <CardError error={update.error} />
    </form>
  );
};

const useRemoveReference = () => {
  const invalidate = useInvalidateReferences();
  const remove = useMutation(orpc.reference.remove.mutationOptions({ onSettled: invalidate }));

  const confirm = ({ id, name }: ReferenceSummary, description: string) => {
    alertDialog.open(`Delete ${name}?`, {
      action: {
        label: "Delete",
        onClick: () => {
          remove.mutate({ id });
        },
      },
      description,
    });
  };

  return { confirm, error: remove.error, isPending: remove.isPending };
};

const OwnReference = ({ handle, reference }: { handle: string; reference: ReferenceSummary }) => {
  const remove = useRemoveReference();
  const [editingTags, setEditingTags] = useState(false);
  const building = inFlightBuilds(reference.builds).length > 0;

  const facts = [
    reference.builds.length > 0 && !building ? buildLabel(reference.builds) : "",
    reference.author === null || reference.author.name === "" ? "" : `by ${reference.author.name}`,
  ].filter((fact) => fact !== "");

  return (
    <ReferenceCard
      reference={reference}
      menu={
        <CardMenu name={reference.name} pending={remove.isPending}>
          <DropdownMenuItem
            onClick={() => {
              setEditingTags(true);
            }}
          >
            {reference.tags.length === 0 ? "Add tags" : "Edit tags"}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={building}
            variant="destructive"
            onClick={() => {
              remove.confirm(reference, "Its files go too. This can't be undone.");
            }}
          >
            Delete
          </DropdownMenuItem>
        </CardMenu>
      }
    >
      {facts.length === 0 ? null : (
        <p className="text-muted-foreground truncate text-xs">{facts.join(" · ")}</p>
      )}
      {editingTags ? (
        <TagEditor
          reference={reference}
          onDone={() => {
            setEditingTags(false);
          }}
        />
      ) : null}
      {!editingTags && reference.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {reference.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </div>
      ) : null}
      <BuildLinks
        builds={reference.builds.filter((build) => build.status === "ready").slice(0, 1)}
        className="relative z-1 w-fit"
        handle={handle}
      />
      <CardError error={remove.error} />
    </ReferenceCard>
  );
};

const OwnComponentCard = ({
  component,
  reference,
}: {
  component: OwnComponent;
  reference: ReferenceSummary | null;
}) => {
  const invalidate = useInvalidateReferences();
  const removeReference = useRemoveReference();
  const [editingTags, setEditingTags] = useState(false);

  const visibility = useMutation(
    orpc.component.setVisibility.mutationOptions({ onSettled: invalidate }),
  );

  const unpublish = useMutation(
    orpc.component.unpublish.mutationOptions({ onSettled: invalidate }),
  );

  const isPublic = component.visibility === "public";
  const building = reference !== null && inFlightBuilds(reference.builds).length > 0;

  const confirmUnpublish = () => {
    alertDialog.open(`Unpublish ${component.name}?`, {
      action: {
        label: "Unpublish",
        onClick: () => {
          unpublish.mutate({ slug: component.slug });
        },
      },
      description: "Its page, preview link and every build are deleted. This can't be undone.",
    });
  };

  return (
    <ComponentCard
      building={building}
      component={component}
      menu={
        <CardMenu
          name={component.name}
          pending={visibility.isPending || unpublish.isPending || removeReference.isPending}
        >
          <DropdownMenuLinkItem
            render={<Link href={component.previewUrl} rel="noreferrer" target="_blank" />}
          >
            Open preview
          </DropdownMenuLinkItem>
          {reference ? (
            <>
              <DropdownMenuLinkItem render={<Link href={`/ui/${referenceSlug(reference.id)}`} />}>
                Open reference
              </DropdownMenuLinkItem>
              <DropdownMenuItem
                onClick={() => {
                  setEditingTags(true);
                }}
              >
                {reference.tags.length === 0 ? "Add tags" : "Edit tags"}
              </DropdownMenuItem>
            </>
          ) : null}
          <DropdownMenuItem
            onClick={() => {
              visibility.mutate({
                slug: component.slug,
                visibility: isPublic ? "private" : "public",
              });
            }}
          >
            {isPublic ? "Make private" : "Make public"}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={confirmUnpublish}>
            Unpublish
          </DropdownMenuItem>
          {reference ? (
            <DropdownMenuItem
              disabled={building}
              variant="destructive"
              onClick={() => {
                removeReference.confirm(
                  reference,
                  "The saved reference and its files go. The component stays. This can't be undone.",
                );
              }}
            >
              Delete reference
            </DropdownMenuItem>
          ) : null}
        </CardMenu>
      }
    >
      {editingTags && reference ? (
        <TagEditor
          reference={reference}
          onDone={() => {
            setEditingTags(false);
          }}
        />
      ) : null}
      <CardError error={visibility.error ?? unpublish.error ?? removeReference.error} />
    </ComponentCard>
  );
};

const Message = ({ children }: { children: ReactNode }) => (
  <div className="rule-t text-muted-foreground flex flex-1 items-center justify-center p-6 text-center text-sm">
    <p>{children}</p>
  </div>
);

/** A profile as its owner sees it: every component, private ones included, among their references. */
export const OwnerFeed = ({
  components,
  handle,
  references,
}: {
  components: OwnComponent[];
  handle: string;
  references: ReferenceSummary[];
}) => {
  const componentList = useQuery(orpc.component.list.queryOptions({ initialData: components }));

  const referenceList = useQuery(
    orpc.reference.list.queryOptions({
      initialData: references,
      refetchInterval: (query) =>
        query.state.data?.some((reference) => isSettling(reference.status)) === true
          ? SETTLING_POLL_MS
          : false,
    }),
  );

  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const all = feedItems(componentList.data, referenceList.data);

  const { references: shown } = matchReferences(all, {
    limit: all.length,
    query,
    tags: tag === null ? [] : [tag],
  });

  if (all.length === 0) {
    return (
      <Message>
        Nothing here yet. Save something with the{" "}
        <Link className="underline" href="/install/extension">
          extension
        </Link>{" "}
        or{" "}
        <Link className="underline" href="/references/new">
          add a reference
        </Link>
        , then have it built.
      </Message>
    );
  }

  return (
    <>
      <div className="rule-t hatch flex h-14 shrink-0 items-center gap-3 overflow-x-auto px-4 sm:h-16">
        <Input
          aria-label="Search your profile"
          className="bg-background dark:bg-background w-56 shrink-0"
          placeholder="Search"
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.currentTarget.value);
          }}
        />
        {tagCounts(all).map((entry) => (
          <Button
            key={entry.tag}
            aria-pressed={tag === entry.tag}
            className="shrink-0"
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
      {shown.length === 0 ? (
        <Message>Nothing matches. Try other words or another tag.</Message>
      ) : (
        <FeedLayout items={shown}>
          {(item) =>
            item.kind === "component" ? (
              <OwnComponentCard
                key={item.id}
                component={item.component}
                reference={item.reference}
              />
            ) : (
              <OwnReference key={item.id} handle={handle} reference={item.reference} />
            )
          }
        </FeedLayout>
      )}
    </>
  );
};
