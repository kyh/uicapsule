"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ExternalLinkIcon } from "lucide-react";
import type { Reference, ReferenceFile } from "@repo/contract/reference/reference-contract";
import { isSettling } from "@repo/contract/reference/reference-schema";
import { Button } from "@repo/ui/components/button";
import { Tabs, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { useQuery } from "@tanstack/react-query";

import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { authClient } from "#/lib/auth-client.ts";
import { orpc } from "#/orpc/react.tsx";
import { usePanelLayout } from "./panel-layout.ts";
import { ReferenceInfo } from "./reference-info.tsx";
import { ToolbarButton } from "./toolbar-button.tsx";
import { WorkspaceShell } from "./workspace-shell.tsx";

const WORKSPACE_ID = "reference-workspace";

const OPEN_ORIGINAL = "Open where it was saved";

const SETTLING_POLL_MS = 2000;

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

const Stage = ({ reference }: { reference: Reference }) => {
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
          <TabsList aria-label="Saved files" className="relative h-7 gap-0.5 bg-transparent p-0">
            <TabsIndicator className="bg-accent rounded-md shadow-none" />
            {reference.files.map((entry, index) => (
              <TabsTrigger
                key={entry.url}
                value={index}
                className="text-muted-foreground hover:text-foreground data-active:text-foreground relative h-7 flex-none rounded-md border-0 px-2.5 text-xs"
              >
                {entry.contentType.startsWith("video/") ? "Recording" : "Screenshot"} {index + 1}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}
    </div>
  );
};

const ReferenceView = ({ handle, reference }: { handle: string; reference: Reference }) => {
  const panels = usePanelLayout();
  const original = reference.source?.url ?? reference.links[0];

  return (
    <WorkspaceShell
      id={WORKSPACE_ID}
      panels={panels}
      infoLabel="Reference details"
      infoDescription={reference.name}
      info={<ReferenceInfo handle={handle} reference={reference} />}
      toolbarEnd={
        original === undefined ? null : (
          <ToolbarButton
            label={OPEN_ORIGINAL}
            nativeButton={false}
            render={
              <a href={original} target="_blank" rel="noreferrer" aria-label={OPEN_ORIGINAL} />
            }
          >
            <ExternalLinkIcon />
          </ToolbarButton>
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

const Loading = () => (
  <div className="h-[calc(100dvh-(--spacing(16)))] border-t p-3">
    <WireframeLoader className="h-full w-full" />
  </div>
);

const SignedInReference = ({ handle, id }: { handle: string; id: string }) => {
  const reference = useQuery(
    orpc.reference.get.queryOptions({
      input: { id },
      refetchInterval: (query) =>
        query.state.data !== undefined && isSettling(query.state.data.status)
          ? SETTLING_POLL_MS
          : false,
    }),
  );

  if (reference.isPending) {
    return <Loading />;
  }

  if (reference.isError) {
    return (
      <Notice>
        <h1 className="text-lg font-medium">Reference not found</h1>
        <p className="text-muted-foreground text-sm">
          It was deleted, or it belongs to another account. References are private to whoever saved
          them.
        </p>
        <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
          Back to the gallery
        </Button>
      </Notice>
    );
  }

  return <ReferenceView handle={handle} reference={reference.data} />;
};

/**
 * One saved reference in the same workspace as a component's detail page: its capture where the
 * live preview would be, its details beside it, and Build this where the install command would be.
 * References are private, so it only renders for the account that saved it.
 */
export const ReferenceWorkspace = ({ id }: { id: string }) => {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <Loading />;
  }

  if (!session) {
    return (
      <Notice>
        <h1 className="text-lg font-medium">Sign in to see this reference</h1>
        <p className="text-muted-foreground text-sm">
          References are private to the account that saved them.
        </p>
        <Button nativeButton={false} render={<Link href="/auth/login" />}>
          Sign in
        </Button>
      </Notice>
    );
  }

  return <SignedInReference handle={session.user.username ?? ""} id={id} />;
};
