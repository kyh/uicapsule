import { useState } from "react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { CopyButton } from "@repo/ui/components/copy-button";
import { ArrowLeftIcon, ArrowUpRightIcon, CheckIcon, HammerIcon, SparklesIcon } from "lucide-react";

import { CoverMedia } from "./cover-media.tsx";

import type { ComponentEntry, GalleryEntry, ReferenceEntry } from "./gallery-schema.ts";

type Handoff = "idle" | "sending" | "sent" | "failed";

const handoffLabel = (entry: GalleryEntry, handoff: Handoff) => {
  if (handoff === "failed") {
    return "Couldn't send, try again";
  }

  if (handoff === "sent") {
    return "Sent to the chat";
  }

  return entry.kind === "reference" ? "Build this" : "Use this component";
};

const BUILD_STATUS = {
  building: "Being built",
  built: "Built",
  failed: "Last build failed",
  saved: "Not built yet",
} satisfies Record<ReferenceEntry["build"], string>;

const InstallCommand = ({ entry }: { entry: ComponentEntry }) => {
  if (entry.install !== null) {
    return (
      <div className="bg-muted flex items-center gap-2 rounded-md py-1 pr-1 pl-3">
        <code className="cap-center min-w-0 flex-1 truncate text-xs select-all">
          {entry.install}
        </code>
        <CopyButton label="Copy install command" size="icon-sm" value={entry.install} />
      </div>
    );
  }

  if (entry.sourceUrl !== null) {
    return (
      <p className="text-muted-foreground text-sm">
        Hosted elsewhere, so there is no install command: the source lives at{" "}
        <code className="text-xs">{entry.sourceUrl}</code>.
      </p>
    );
  }

  return (
    <p className="text-muted-foreground text-sm">
      Published by @{entry.by}. Your agent reads its source with get_ui_details.
    </p>
  );
};

const ReferenceStatus = ({ entry }: { entry: ReferenceEntry }) => (
  <p className="text-muted-foreground text-sm">
    {entry.by === null ? "Your reference" : `A reference by @${entry.by}`}, not a component yet:{" "}
    {BUILD_STATUS[entry.build].toLowerCase()}
    {entry.author === null ? "" : `, made by ${entry.author}`}.
  </p>
);

/**
 * One result, as the site's detail page shows it, with the two ways out of the view. A component
 * carries its install command and hands off to install it; a reference, a component not built yet,
 * hands off to build it.
 */
export const ComponentDetail = ({
  entry,
  onBack,
  onOpenLink,
  onUse,
}: {
  entry: GalleryEntry;
  onBack: () => void;
  onOpenLink: (url: string) => void;
  onUse: (entry: GalleryEntry) => Promise<boolean>;
}) => {
  const [handoff, setHandoff] = useState<Handoff>("idle");

  const handOff = async () => {
    setHandoff("sending");
    setHandoff((await onUse(entry)) ? "sent" : "failed");
  };

  const idleIcon =
    entry.kind === "reference" ? (
      <HammerIcon data-icon="inline-start" />
    ) : (
      <SparklesIcon data-icon="inline-start" />
    );

  return (
    <article className="flex flex-col">
      <div className="flex h-12 items-center gap-2 border-b px-2">
        <Button aria-label="Back to the gallery" onClick={onBack} size="icon-sm" variant="ghost">
          <ArrowLeftIcon />
        </Button>
        <h1 className="cap-center truncate font-mono text-sm uppercase">{entry.name}</h1>
      </div>
      <div className="grid md:grid-cols-[3fr_2fr]">
        <div className="p-3">
          <CoverMedia cover={entry.cover} />
        </div>
        <div className="flex flex-col gap-4 px-4 pt-1 pb-4 md:py-3 md:pl-1">
          {entry.description === "" ? null : (
            <p className="text-sm text-pretty">{entry.description}</p>
          )}
          {entry.tags.length === 0 ? null : (
            <ul className="flex flex-wrap gap-1">
              {entry.tags.map((tag) => (
                <li key={tag}>
                  <Badge variant="secondary">{tag}</Badge>
                </li>
              ))}
            </ul>
          )}
          {entry.kind === "reference" ? (
            <ReferenceStatus entry={entry} />
          ) : (
            <InstallCommand entry={entry} />
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={handoff === "sending" || handoff === "sent"}
              loading={handoff === "sending"}
              onClick={() => {
                void handOff();
              }}
            >
              {handoff === "sent" ? <CheckIcon data-icon="inline-start" /> : idleIcon}
              {handoffLabel(entry, handoff)}
            </Button>
            <Button
              onClick={() => {
                onOpenLink(entry.url);
              }}
              variant="outline"
            >
              Open on UICapsule
              <ArrowUpRightIcon data-icon="inline-end" />
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
};
