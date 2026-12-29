"use client";

import type { HTMLAttributes, ReactNode } from "react";
import type { BundledLanguage, CodeOptionsMultipleThemes, SpecialLanguage } from "shiki";
import { createContext, use, useEffect, useMemo, useState } from "react";
import {
  transformerNotationDiff,
  transformerNotationErrorLevel,
  transformerNotationFocus,
  transformerNotationHighlight,
  transformerNotationWordHighlight,
} from "@shikijs/transformers";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { codeToHast } from "shiki";

import type { IconType } from "@icons-pack/react-simple-icons";
import { filenamePatterns } from "./code-block-icons.ts";
import { CopyButton } from "./copy-button.tsx";
import type { CopyButtonProps } from "./copy-button.tsx";
import { useControllableState } from "#/hooks/use-controllable-state.ts";
import { cn } from "cn";

const noop = () => null;

export type { BundledLanguage, SpecialLanguage } from "shiki";

const lineNumberClassNames = cn(
  "[&_code]:[counter-reset:line]",
  "[&_code]:[counter-increment:line_0]",
  "[&_.line]:before:content-[counter(line)]",
  "[&_.line]:before:inline-block",
  "[&_.line]:before:[counter-increment:line]",
  "[&_.line]:before:w-4",
  "[&_.line]:before:mr-4",
  "[&_.line]:before:text-(length:--text-ui)",
  "[&_.line]:before:text-right",
  "[&_.line]:before:text-muted-foreground",
  "[&_.line]:before:font-mono",
  "[&_.line]:before:select-none",
);

const themeClassNames = cn(
  "[&_.shiki]:text-(--shiki-light)",
  "[&_.shiki]:[font-style:var(--shiki-light-font-style)]",
  "[&_.shiki]:[font-weight:var(--shiki-light-font-weight)]",
  "[&_.shiki]:[text-decoration:var(--shiki-light-text-decoration)]",
  "[&_.shiki_span]:text-(--shiki-light)",
  "[&_.shiki_span]:[font-style:var(--shiki-light-font-style)]",
  "[&_.shiki_span]:[font-weight:var(--shiki-light-font-weight)]",
  "[&_.shiki_span]:[text-decoration:var(--shiki-light-text-decoration)]",
  "dark:[&_.shiki]:text-(--shiki-dark)",
  "dark:[&_.shiki]:[font-style:var(--shiki-dark-font-style)]",
  "dark:[&_.shiki]:[font-weight:var(--shiki-dark-font-weight)]",
  "dark:[&_.shiki]:[text-decoration:var(--shiki-dark-text-decoration)]",
  "dark:[&_.shiki_span]:text-(--shiki-dark)",
  "dark:[&_.shiki_span]:[font-style:var(--shiki-dark-font-style)]",
  "dark:[&_.shiki_span]:[font-weight:var(--shiki-dark-font-weight)]",
  "dark:[&_.shiki_span]:[text-decoration:var(--shiki-dark-text-decoration)]",
);

const lineHighlightClassNames = cn(
  "[&_.line.highlighted]:bg-blue-50",
  "[&_.line.highlighted]:after:bg-blue-500",
  "[&_.line.highlighted]:after:absolute",
  "[&_.line.highlighted]:after:left-0",
  "[&_.line.highlighted]:after:top-0",
  "[&_.line.highlighted]:after:bottom-0",
  "[&_.line.highlighted]:after:w-0.5",
  "dark:[&_.line.highlighted]:bg-blue-500/10",
);

const lineDiffClassNames = cn(
  "[&_.line.diff]:after:absolute",
  "[&_.line.diff]:after:left-0",
  "[&_.line.diff]:after:top-0",
  "[&_.line.diff]:after:bottom-0",
  "[&_.line.diff]:after:w-0.5",
  "[&_.line.diff.add]:bg-emerald-50",
  "[&_.line.diff.add]:after:bg-emerald-500",
  "[&_.line.diff.remove]:bg-rose-50",
  "[&_.line.diff.remove]:after:bg-rose-500",
  "dark:[&_.line.diff.add]:bg-emerald-500/10",
  "dark:[&_.line.diff.remove]:bg-rose-500/10",
);

const lineFocusedClassNames = cn(
  "[&_code:has(.focused)_.line]:blur-2xs",
  "[&_code:has(.focused)_.line.focused]:blur-none",
);

const wordHighlightClassNames = cn(
  "[&_.highlighted-word]:bg-blue-50",
  "dark:[&_.highlighted-word]:bg-blue-500/10",
);

const codeBlockClassName = cn(
  "bg-background mt-0 text-sm",
  "[&_pre]:py-4",
  "[&_code]:w-full",
  "[&_code]:grid",
  "[&_code]:overflow-x-auto",
  "[&_code]:bg-transparent",
  "[&_.line]:px-4",
  "[&_.line]:w-full",
  "[&_.line]:relative",
);

const highlight = async (
  code: string,
  language?: BundledLanguage | SpecialLanguage,
  themes?: CodeOptionsMultipleThemes["themes"],
) =>
  await codeToHast(code, {
    defaultColor: false,
    lang: language ?? "typescript",
    themes: themes ?? {
      dark: "github-dark-default",
      light: "github-light",
    },
    transformers: [
      transformerNotationDiff({
        matchAlgorithm: "v3",
      }),
      transformerNotationHighlight({
        matchAlgorithm: "v3",
      }),
      transformerNotationWordHighlight({
        matchAlgorithm: "v3",
      }),
      transformerNotationFocus({
        matchAlgorithm: "v3",
      }),
      transformerNotationErrorLevel({
        matchAlgorithm: "v3",
      }),
    ],
  });

interface CodeBlockData {
  language: string;
  filename: string;
  code: string;
}

interface CodeBlockContextType {
  value: string | undefined;
  onValueChange: ((value: string) => void) | undefined;
  data: CodeBlockData[];
}

const CodeBlockContext = createContext<CodeBlockContextType>({
  data: [],
  onValueChange: undefined,
  value: undefined,
});

export type CodeBlockProps = HTMLAttributes<HTMLDivElement> & {
  /** `bare` leaves the box to the panel it fills. */
  variant?: "bare" | "default";
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  data: CodeBlockData[];
};

export const CodeBlock = ({
  value: controlledValue,
  onValueChange: controlledOnValueChange,
  defaultValue,
  className,
  data,
  variant = "default",
  ...props
}: CodeBlockProps) => {
  const [value, onValueChange] = useControllableState({
    defaultProp: defaultValue ?? "",
    onChange: controlledOnValueChange,
    prop: controlledValue,
  });

  const context = useMemo(() => ({ data, onValueChange, value }), [value, onValueChange, data]);

  return (
    <CodeBlockContext.Provider value={context}>
      <div
        className={cn(
          "size-full overflow-hidden",
          variant === "default" && "rounded-md border",
          className,
        )}
        {...props}
      />
    </CodeBlockContext.Provider>
  );
};

export type CodeBlockHeaderProps = HTMLAttributes<HTMLDivElement>;

export const CodeBlockHeader = ({ className, ...props }: CodeBlockHeaderProps) => (
  <div
    className={cn("bg-secondary flex flex-row items-center border-b p-1", className)}
    {...props}
  />
);

export type CodeBlockFilesProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  children: (item: CodeBlockData) => ReactNode;
};

export const CodeBlockFiles = ({ className, children, ...props }: CodeBlockFilesProps) => {
  const { data } = use(CodeBlockContext);

  return (
    <div className={cn("flex grow flex-row items-center gap-2", className)} {...props}>
      {data.map(children)}
    </div>
  );
};

export type CodeBlockFilenameProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  children: string;
  icon?: IconType;
  value?: string;
};

export const CodeBlockFilename = ({
  className,
  icon,
  value,
  children,
  ...props
}: CodeBlockFilenameProps) => {
  const { value: activeValue } = use(CodeBlockContext);

  const Icon = icon ?? filenamePatterns.find(([pattern]) => pattern.test(children))?.[1];

  if (value !== activeValue) {
    return null;
  }

  return (
    <div
      className={cn(
        "bg-secondary text-muted-foreground flex items-center gap-2 px-4 py-1.5 text-xs",
        className,
      )}
      {...props}
    >
      {Icon && <Icon className="size-4 shrink-0" />}
      <span className="flex-1 truncate">{children}</span>
    </div>
  );
};

export type CodeBlockCopyButtonProps = Omit<CopyButtonProps, "value">;

export const CodeBlockCopyButton = ({ ...props }: CodeBlockCopyButtonProps) => {
  const { data, value } = use(CodeBlockContext);
  const code = data.find((item) => item.language === value)?.code;

  return <CopyButton label="Copy code" value={code} {...props} />;
};

type CodeBlockFallbackProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  children: string;
};

const CodeBlockFallback = ({ children, ...props }: CodeBlockFallbackProps) => (
  <div {...props}>
    <pre className="w-full">
      <code>
        {children.split("\n").map((line, lineNumber) => (
          <span className="line" key={lineNumber}>
            {line}
          </span>
        ))}
      </code>
    </pre>
  </div>
);

export type CodeBlockBodyProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  children: (item: CodeBlockData) => ReactNode;
};

export const CodeBlockBody = ({ children, ...props }: CodeBlockBodyProps) => {
  const { data } = use(CodeBlockContext);

  return <div {...props}>{data.map(children)}</div>;
};

export type CodeBlockItemProps = HTMLAttributes<HTMLDivElement> & {
  value: string;
  lineNumbers?: boolean;
};

export const CodeBlockItem = ({
  children,
  lineNumbers = true,
  className,
  value,
  ...props
}: CodeBlockItemProps) => {
  const { value: activeValue } = use(CodeBlockContext);

  if (value !== activeValue) {
    return null;
  }

  return (
    <div
      className={cn(
        codeBlockClassName,
        lineHighlightClassNames,
        lineDiffClassNames,
        lineFocusedClassNames,
        wordHighlightClassNames,
        themeClassNames,
        lineNumbers && lineNumberClassNames,
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export type CodeBlockContentProps = HTMLAttributes<HTMLDivElement> & {
  themes?: CodeOptionsMultipleThemes["themes"];
  language?: BundledLanguage | SpecialLanguage;
  syntaxHighlighting?: boolean;
  children: string;
};

export const CodeBlockContent = ({
  children,
  themes,
  language,
  syntaxHighlighting = true,
  ...props
}: CodeBlockContentProps) => {
  const [highlighted, setHighlighted] = useState<{
    root: Awaited<ReturnType<typeof highlight>>;
    source: string;
    language: CodeBlockContentProps["language"];
    themes: CodeBlockContentProps["themes"];
  } | null>(null);

  useEffect(() => {
    if (!syntaxHighlighting) {
      return noop;
    }

    let active = true;

    const updateHighlight = async () => {
      try {
        const root = await highlight(children, language, themes);

        if (active) {
          setHighlighted({ language, root, source: children, themes });
        }
      } catch (error) {
        console.error(error);
      }
    };

    void updateHighlight();

    return () => {
      active = false;
    };
  }, [children, themes, syntaxHighlighting, language]);

  const root =
    highlighted?.source === children &&
    highlighted.language === language &&
    highlighted.themes === themes
      ? highlighted.root
      : null;

  if (!(syntaxHighlighting && root !== null && root.children.length > 0)) {
    return <CodeBlockFallback {...props}>{children}</CodeBlockFallback>;
  }

  return <div {...props}>{toJsxRuntime(root, { Fragment, jsx, jsxs })}</div>;
};
