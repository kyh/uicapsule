"use client";

import type { ReactNode } from "react";
import { Suspense } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DownloadIcon } from "lucide-react";
import { CopyStateIcon, useCopyToClipboard } from "@repo/ui/components/copy-button";
import { Spinner } from "@repo/ui/components/spinner";
import { Tabs, TabsIndicator, TabsList, TabsContent, TabsTrigger } from "@repo/ui/components/tabs";
import { toast } from "@repo/ui/components/toast";
import { cn } from "cn";

import { componentAgentPrompt } from "#/lib/agent/mcp-install-prompt.ts";
import { downloadZip, installCommand, sourceFilesQuery } from "./source-files.ts";
import { INSTALL_TABS, installTabSchema } from "./install-tab.ts";
import { useInstallTab } from "./install-tab-store.tsx";

const LABELS = { download: "Download", install: "Install", prompt: "Prompt" } as const;

const FADE_RIGHT =
  "[scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]";

const FIELD_CLASS =
  "group/field bg-muted hover:bg-accent focus-visible:ring-ring/50 flex w-full cursor-pointer gap-2 rounded-lg border pr-3 pl-3 text-left transition-colors outline-none focus-visible:ring-3 disabled:cursor-progress";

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
    <button
      type="button"
      aria-label={isCopied ? "Copied" : label}
      className={cn(FIELD_CLASS, multiline ? "items-start py-2.5" : "h-10 items-center")}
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
            "min-w-0 flex-1 overflow-x-auto font-[monospace] text-xs whitespace-nowrap",
            FADE_RIGHT,
          )}
        >
          {value}
        </code>
      )}
      <FieldIcon>
        <CopyStateIcon copied={isCopied} />
      </FieldIcon>
    </button>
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
    <button
      type="button"
      aria-label={`Download ${slug}.zip`}
      disabled={download.isPending}
      className={cn(FIELD_CLASS, "h-10 items-center")}
      onClick={() => {
        download.mutate();
      }}
    >
      <code
        className={cn(
          "min-w-0 flex-1 overflow-x-auto font-[monospace] text-xs whitespace-nowrap",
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
    </button>
  );
};

const InstallTabsBox = ({
  name,
  slug,
  className,
}: {
  name: string;
  slug: string;
  className?: string;
}) => {
  const [tab, setTab] = useInstallTab();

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
      <TabsList aria-label="Get the code" className="-ml-2 h-6 gap-0.5 bg-transparent p-0">
        <TabsIndicator className="bg-accent rounded-md shadow-none" />
        {INSTALL_TABS.map((value) => (
          <TabsTrigger
            key={value}
            value={value}
            className="text-muted-foreground data-active:text-foreground not-data-active:hover:text-primary h-6 flex-none px-2 text-xs font-medium transition-colors"
          >
            {LABELS[value]}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="install">
        <CopyField
          label="Copy install command"
          value={installCommand(slug)}
          toastMessage="Copied install command"
        />
      </TabsContent>
      <TabsContent value="download">
        <DownloadField slug={slug} />
      </TabsContent>
      <TabsContent value="prompt">
        <CopyField
          multiline
          label="Copy prompt for your agent"
          value={componentAgentPrompt({ name, slug })}
          toastMessage="Copied prompt. Paste it into your agent."
        />
      </TabsContent>
    </Tabs>
  );
};

export const InstallTabs = ({
  name,
  slug,
  className,
}: {
  name: string;
  slug: string;
  className?: string;
}) => (
  <Suspense fallback={<section aria-busy="true" className={cn("h-[4.5rem]", className)} />}>
    <InstallTabsBox name={name} slug={slug} className={className} />
  </Suspense>
);
