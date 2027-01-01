"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  RiBracesLine,
  RiCodeSSlashLine,
  RiFileLine,
  RiFileTextLine,
  RiHashtag,
  RiImageLine,
  RiReactjsLine,
} from "@remixicon/react";
import { CodeXmlIcon, ExternalLinkIcon, XIcon } from "lucide-react";
import type { BundledLanguage } from "shiki";
import { Button } from "@repo/ui/components/button";
import {
  CodeBlock,
  CodeBlockBody,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockItem,
} from "@repo/ui/components/code-block";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";
import { Tabs, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { toast } from "@repo/ui/components/toast";

import type { ComponentSummary, SourceFile } from "#/lib/references/component-schema.ts";
import { upstreamHost } from "#/lib/references/upstream.ts";
import { sourceFilesQuery } from "./source-files.ts";
import { TooltipButton } from "@repo/ui/components/tooltip-button";

const extensionToLanguageMap = {
  cjs: "javascript",
  css: "css",
  html: "html",
  js: "javascript",
  json: "json",
  jsx: "jsx",
  md: "markdown",
  mdx: "mdx",
  mjs: "javascript",
  scss: "scss",
  sh: "bash",
  svg: "xml",
  ts: "typescript",
  tsx: "tsx",
  yaml: "yaml",
  yml: "yaml",
} satisfies Record<string, BundledLanguage>;

const isKnownExtension = (ext: string): ext is keyof typeof extensionToLanguageMap =>
  ext in extensionToLanguageMap;

const extensionOf = (path: string) => path.split(".").pop()?.toLowerCase() ?? "";

const languageOf = (path: string) => {
  const ext = extensionOf(path);

  return isKnownExtension(ext) ? extensionToLanguageMap[ext] : "txt";
};

const FileIcon = ({ path }: { path: string }) => {
  const className = "text-muted-foreground size-3.5 shrink-0";

  switch (extensionOf(path)) {
    case "tsx":
    case "jsx": {
      return <RiReactjsLine data-icon="inline-start" className={className} />;
    }

    case "ts":
    case "js":
    case "mjs": {
      return <RiCodeSSlashLine data-icon="inline-start" className={className} />;
    }

    case "css":
    case "scss": {
      return <RiHashtag data-icon="inline-start" className={className} />;
    }

    case "json": {
      return <RiBracesLine data-icon="inline-start" className={className} />;
    }

    case "svg":
    case "png":
    case "jpg": {
      return <RiImageLine data-icon="inline-start" className={className} />;
    }

    case "md": {
      return <RiFileTextLine data-icon="inline-start" className={className} />;
    }

    default: {
      return <RiFileLine data-icon="inline-start" className={className} />;
    }
  }
};

const fileRank = (slug: string, path: string) => {
  if (path === `${slug}.tsx`) {
    return 0;
  }

  if (path === "package.json") {
    return 3;
  }

  if (path === "preview.tsx") {
    return 2;
  }

  return 1;
};

const orderFiles = (slug: string, files: SourceFile[]) =>
  files.toSorted(
    (a, b) => fileRank(slug, a.path) - fileRank(slug, b.path) || a.path.localeCompare(b.path),
  );

interface CodeDockProps {
  component: ComponentSummary;
  onClose: () => void;
}

const DockMessage = ({ children }: { children: ReactNode }) => (
  <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-sm">
    {children}
  </div>
);

const LocalCodeDock = ({ slug, onClose }: { slug: string; onClose: () => void }) => {
  const { data, isError } = useQuery(sourceFilesQuery(slug));
  const files = useMemo(() => (data ? orderFiles(slug, data) : []), [data, slug]);
  const [selected, setSelected] = useState<string | null>(null);

  const file = files.find((f) => f.path === selected) ?? files[0];
  const language = languageOf(file?.path ?? "");

  return (
    <CodeBlock
      data={file ? [{ code: file.code, filename: file.path, language }] : []}
      value={language}
      variant="bare"
      className="flex h-full flex-col"
    >
      <div className="flex h-10 shrink-0 items-center gap-2 border-b px-2">
        <div className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]">
          <div className="w-max pr-6">
            <Tabs
              value={file?.path ?? null}
              onValueChange={(path: string) => {
                setSelected(path);
              }}
            >
              <TabsList variant="ghost" aria-label="Source files" className="max-w-none">
                <TabsIndicator />
                {files.map(({ path }) => (
                  <TabsTrigger key={path} value={path}>
                    <FileIcon path={path} />
                    {path}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <CodeBlockCopyButton
            size="icon-sm"
            disabled={!file}
            onCopy={() => {
              toast.success(`Copied ${file?.path ?? "file"}`);
            }}
          />
          <TooltipButton label="Hide code" onClick={onClose}>
            <XIcon />
          </TooltipButton>
        </div>
      </div>
      {isError && <DockMessage>Couldn&apos;t load the source. Try again later.</DockMessage>}
      {!isError && !file && <DockMessage>Loading source…</DockMessage>}
      {file && (
        <CodeBlockBody className="min-h-0 flex-1 overflow-auto select-text">
          {(item) => (
            <CodeBlockItem key={item.filename} value={item.language} className="min-h-full">
              <CodeBlockContent language={language}>{item.code}</CodeBlockContent>
            </CodeBlockItem>
          )}
        </CodeBlockBody>
      )}
    </CodeBlock>
  );
};

const sourceElsewhere = (component: ComponentSummary) => {
  if (component.type === "remote") {
    return {
      description: `The source for ${component.name} lives in its author's GitHub repo.`,
      label: "View source on GitHub",
      url: component.sourceUrl,
    };
  }

  return component.upstream
    ? {
        description: `${component.name} installs one item at a time, as its author wrote it.`,
        label: `Get the source at ${upstreamHost(component.upstream)}`,
        url: component.upstream.url,
      }
    : null;
};

export const CodeDock = ({ component, onClose }: CodeDockProps) => {
  const elsewhere = sourceElsewhere(component);

  if (!elsewhere) {
    return <LocalCodeDock key={component.slug} slug={component.slug} onClose={onClose} />;
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-10 shrink-0 items-center justify-end border-b px-2">
        <TooltipButton label="Hide code" onClick={onClose}>
          <XIcon />
        </TooltipButton>
      </div>
      <div className="flex min-h-0 flex-1 overflow-y-auto">
        <Empty size="sm" className="m-auto flex-none">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CodeXmlIcon />
            </EmptyMedia>
            <EmptyTitle>Code isn&apos;t hosted here</EmptyTitle>
            <EmptyDescription>{elsewhere.description}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="link-dotted"
              size="sm"
              nativeButton={false}
              render={
                <a href={elsewhere.url} target="_blank" rel="noreferrer">
                  <span className="cap-center">{elsewhere.label}</span>
                  <ExternalLinkIcon data-icon="inline-end" />
                </a>
              }
            />
          </EmptyContent>
        </Empty>
      </div>
    </div>
  );
};
