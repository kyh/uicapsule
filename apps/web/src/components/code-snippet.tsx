import { CopyButton } from "@repo/ui/components/copy-button";
import { cn } from "@repo/ui/lib/utils";

export const CodeSnippet = ({
  text,
  label,
  wrap = false,
}: {
  text: string;
  label?: string;
  wrap?: boolean;
}) => (
  <figure className="bg-muted/40 min-w-0 overflow-hidden rounded-lg border">
    <figcaption className="text-muted-foreground flex h-9 items-center justify-between border-b pr-1 pl-3 font-mono text-xs">
      {label}
      <CopyButton
        value={text}
        label={label !== undefined && label !== "" ? `Copy ${label}` : "Copy"}
        size="icon-sm"
      />
    </figcaption>
    <pre
      className={cn(
        "text-foreground p-3 font-mono text-xs leading-relaxed",
        wrap ? "max-h-56 overflow-y-auto whitespace-pre-wrap" : "overflow-x-auto",
      )}
    >
      <code>{text}</code>
    </pre>
  </figure>
);
