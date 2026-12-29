"use client";

import type { ReactNode } from "react";
import { Suspense } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DownloadIcon, ExternalLinkIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { CopyStateIcon, useCopyToClipboard } from "@repo/ui/components/copy-button";
import { Spinner } from "@repo/ui/components/spinner";
import { Tabs, TabsIndicator, TabsList, TabsContent, TabsTrigger } from "@repo/ui/components/tabs";
import { toast } from "@repo/ui/components/toast";
import { cn } from "cn";

import { componentAgentPrompt } from "#/lib/agent/mcp-install-prompt.ts";
import type { LocalContentComponentSummary, Upstream } from "#/lib/content/content-schema.ts";
import { upstreamHost } from "#/lib/content/upstream.ts";
import { downloadZip, installCommand, sourceFilesQuery } from "./source-files.ts";
import { INSTALL_TABS, installTabSchema } from "./install-tab.ts";
import { useInstallTab } from "./install-tab-store.tsx";

const LABELS = { download: "Download", install: "Install", prompt: "Prompt" } as const;

const FADE_RIGHT =
  "[scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]";

const FIELD_CLASS =
  "group/field bg-muted h-auto w-full cursor-pointer gap-2 border px-3 text-left whitespace-normal hover:bg-accent disabled:cursor-progress";

const FieldIcon = ({ children }: { children: ReactNode }) => (
  <span className="group-hover/field:[&>*]:text-foreground flex size-4 shrink-0 items-center justify-center [&>*]:transition-colors">
    {children}
  </span>
);

interface CopyFieldProps {
  label: string;
  value: string;
  toastMessage: string;
  multiline?: boolean;
}

const CopyField = ({ label, value, toastMessage, multiline = false }: CopyFieldProps) => {
  const { copy, isCopied } = useCopyToClipboard({
    onCopy: () => {
      toast.success(toastMessage);
    },
    onError: () => {
      toast.error("Failed to copy to clipboard.");
    },
    value,
  });

  return (
    <Button
      variant="ghost"
      aria-label={isCopied ? "Copied" : label}
      className={cn(FIELD_CLASS, multiline ? "items-start py-2.5" : "h-10")}
      onClick={() => {
        void copy();
      }}
    >
      {multiline ? (
        <span className="text-muted-foreground group-hover/field:text-foreground max-h-28 min-w-0 flex-1 overflow-hidden text-xs leading-relaxed whitespace-pre-line transition-colors [mask-image:linear-gradient(to_bottom,black_calc(100%-2rem),transparent)]">
          {value}
        </span>
      ) : (
        <code
          className={cn(
            "cap-center min-w-0 flex-1 overflow-x-auto font-[monospace] text-xs whitespace-nowrap",
            FADE_RIGHT,
          )}
        >
          {value}
        </code>
      )}
      <FieldIcon>
        <CopyStateIcon copied={isCopied} />
      </FieldIcon>
    </Button>
  );
};

const DownloadField = ({ slug }: { slug: string }) => {
  const queryClient = useQueryClient();

  const download = useMutation({
    mutationFn: async () => {
      await downloadZip(slug, await queryClient.query(sourceFilesQuery(slug)));
    },
    onError: (error) => {
      console.error("Failed to create zip file:", error);
      toast.error("Failed to create zip file", { description: "Please try again later" });
    },
    onSuccess: () => {
      toast.success(`${slug}.zip downloaded`);
    },
  });

  return (
    <Button
      variant="ghost"
      aria-label={`Download ${slug}.zip`}
      disabled={download.isPending}
      className={cn(FIELD_CLASS, "h-10")}
      onClick={() => {
        download.mutate();
      }}
    >
      <code
        className={cn(
          "cap-center min-w-0 flex-1 overflow-x-auto font-[monospace] text-xs whitespace-nowrap",
          FADE_RIGHT,
        )}
      >
        {slug}.zip
      </code>
      <FieldIcon>
        {download.isPending ? (
          <Spinner className="text-muted-foreground size-3.5" />
        ) : (
          <DownloadIcon className="text-muted-foreground size-3.5" />
        )}
      </FieldIcon>
    </Button>
  );
};

const UPSTREAM_TABS = INSTALL_TABS.filter((tab) => tab !== "download");

const UpstreamNote = ({ upstream }: { upstream: Upstream }) => (
  <p className="text-muted-foreground mt-2 text-xs text-pretty">
    Installs one item, straight from its author. See the rest at{" "}
    <a
      href={upstream.url}
      target="_blank"
      rel="noreferrer"
      className="hover:text-foreground inline-flex items-center gap-1 underline decoration-dotted underline-offset-4 transition-colors"
    >
      <span className="cap-center">{upstreamHost(upstream)}</span>
      <ExternalLinkIcon className="size-3 shrink-0" />
    </a>
  </p>
);

interface InstallTabsProps {
  component: LocalContentComponentSummary;
  className?: string;
}

const InstallTabsBox = ({ component, className }: InstallTabsProps) => {
  const { slug, upstream } = component;
  const [picked, setTab] = useInstallTab();
  const tab = upstream && picked === "download" ? "install" : picked;

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        const next = installTabSchema.safeParse(value);

        if (next.success) {
          setTab(next.data);
        }
      }}
      render={<section />}
      className={className}
    >
      <TabsList variant="ghost" aria-label="Get the code" className="-ml-2">
        <TabsIndicator />
        {(upstream ? UPSTREAM_TABS : INSTALL_TABS).map((value) => (
          <TabsTrigger key={value} value={value}>
            {LABELS[value]}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="install">
        <CopyField
          label="Copy install command"
          value={installCommand(upstream ? `${slug}/${upstream.item}` : slug)}
          toastMessage="Copied install command"
        />
        {upstream ? <UpstreamNote upstream={upstream} /> : null}
      </TabsContent>
      <TabsContent value="download">
        <DownloadField slug={slug} />
      </TabsContent>
      <TabsContent value="prompt">
        <CopyField
          multiline
          label="Copy prompt for your agent"
          value={componentAgentPrompt(component)}
          toastMessage="Copied prompt. Paste it into your agent."
        />
      </TabsContent>
    </Tabs>
  );
};

export const InstallTabs = ({ component, className }: InstallTabsProps) => (
  <Suspense fallback={<section aria-busy="true" className={cn("h-[4.75rem]", className)} />}>
    <InstallTabsBox component={component} className={className} />
  </Suspense>
);
