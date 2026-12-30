"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ExternalLinkIcon } from "lucide-react";
import type {
  PublicReference,
  Reference,
  ReferenceFile,
} from "@repo/contract/reference/reference-contract";
import { Button } from "@repo/ui/components/button";
import { Tabs, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { useQuery } from "@tanstack/react-query";

import { referencePollMs } from "#/lib/reference-poll.ts";
import { orpc } from "#/orpc/react.tsx";
import { usePanelLayout } from "./panel-layout.ts";
import { PublicReferenceInfo, ReferenceInfo } from "./reference-info.tsx";
import { TooltipButton } from "@repo/ui/components/tooltip-button";
import { WorkspaceShell } from "./workspace-shell.tsx";

const WORKSPACE_ID = "reference-workspace";

const OPEN_ORIGINAL = "Open where it was saved";

const FileMedia = ({ file, name }: { file: ReferenceFile; name: string }) =>
  file.contentType.startsWith("video/") ? (
    <video
      key={file.url}
      aria-label={name}
      autoPlay
      className="size-full object-contain"
      controls
      loop
      muted
      playsInline
      src={file.url}
    />
  ) : (
    <Image
      key={file.url}
      alt={name}
      className="object-contain"
      fill
      sizes="(min-width: 768px) 70vw, 100vw"
      src={file.url}
      unoptimized
    />
  );

type Shown = Pick<Reference, "files" | "links" | "name"> & { source: { url: string } | null };

const Stage = ({ reference }: { reference: Shown }) => {
  const [shown, setShown] = useState(0);
  const file = reference.files[shown] ?? reference.files[0];
  const original = reference.source?.url ?? reference.links[0];

  return (
    <div className="relative flex h-full min-h-0 flex-col gap-3 px-3 pb-3 md:px-6">
      <div className="bg-muted relative min-h-0 flex-1 overflow-hidden rounded-lg border">
        {file ? (
          <FileMedia file={file} name={reference.name} />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-muted-foreground text-sm">Saved as a link, with nothing captured.</p>
            {original === undefined ? null : (
              <Button
                variant="outline"
                nativeButton={false}
                render={<a aria-label="Open it" href={original} rel="noreferrer" target="_blank" />}
              >
                Open it
                <ExternalLinkIcon data-icon="inline-end" />
              </Button>
            )}
          </div>
        )}
      </div>
      {reference.files.length > 1 ? (
        <Tabs
          value={shown}
          className="self-center"
          onValueChange={(index: number) => {
            setShown(index);
          }}
        >
          <TabsList aria-label="Saved files" variant="ghost">
            <TabsIndicator />
            {reference.files.map((entry, index) => (
              <TabsTrigger key={entry.url} value={index}>
                {entry.contentType.startsWith("video/") ? "Recording" : "Screenshot"} {index + 1}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}
    </div>
  );
};

const ReferenceView = ({ info, reference }: { info: ReactNode; reference: Shown }) => {
  const panels = usePanelLayout();
  const original = reference.source?.url ?? reference.links[0];

  return (
    <WorkspaceShell
      id={WORKSPACE_ID}
      panels={panels}
      infoLabel="Reference details"
      infoDescription={reference.name}
      info={info}
      toolbarEnd={
        original === undefined ? null : (
          <TooltipButton
            label={OPEN_ORIGINAL}
            nativeButton={false}
            render={
              <a href={original} target="_blank" rel="noreferrer" aria-label={OPEN_ORIGINAL} />
            }
          >
            <ExternalLinkIcon />
          </TooltipButton>
        )
      }
    >
      <Stage reference={reference} />
    </WorkspaceShell>
  );
};

const Notice = ({ children }: { children: ReactNode }) => (
  <div className="flex h-[calc(100dvh-(--spacing(16)))] items-center justify-center border-t p-6">
    <div className="flex max-w-sm flex-col items-center gap-4 text-center">{children}</div>
  </div>
);

interface ReferenceWorkspaceProps {
  id: string;
  handle: string;
  /** The reference as the page read it for the signed-in account; `null` when it has none by this id. */
  initialData: Reference | null;
}

/**
 * One saved reference in the same workspace as a component's detail page: its capture where the
 * live preview would be, its details beside it, and Build this where the install command would be.
 * This is its owner's view, which the page reads for the signed-in account and this keeps fresh,
 * polling while it settles or a build is under way; anyone else gets `PublicReferenceWorkspace`.
 */
export const ReferenceWorkspace = ({ id, handle, initialData }: ReferenceWorkspaceProps) => {
  const reference = useQuery(
    orpc.reference.get.queryOptions({
      enabled: initialData !== null,
      initialData: initialData ?? undefined,
      input: { id },
      refetchInterval: (query) => referencePollMs(query.state.data),
    }),
  );

  if (initialData === null || reference.isError) {
    return (
      <Notice>
        <h1 className="text-lg font-semibold">Reference not found</h1>
        <p className="text-muted-foreground text-sm">
          It was deleted, or it is private to the account that saved it.
        </p>
        <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
          Back to the gallery
        </Button>
      </Notice>
    );
  }

  const shown = reference.data ?? initialData;

  return (
    <ReferenceView info={<ReferenceInfo handle={handle} reference={shown} />} reference={shown} />
  );
};

/** Someone's public reference, as anyone but its owner opens it: the same workspace, read only. */
export const PublicReferenceWorkspace = ({ reference }: { reference: PublicReference }) => (
  <ReferenceView info={<PublicReferenceInfo reference={reference} />} reference={reference} />
);
