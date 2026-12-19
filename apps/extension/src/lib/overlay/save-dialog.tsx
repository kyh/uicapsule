import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/dialog";
import { Field as UiField, FieldError } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Textarea } from "@repo/ui/components/textarea";

import type { Session } from "../messages.ts";

export type FieldKey =
  | "authorName"
  | "authorUrl"
  | "creditName"
  | "creditUrl"
  | "description"
  | "name"
  | "tags";

export type Fields = Record<FieldKey, string>;

export type FieldErrors = Partial<Record<FieldKey, string>>;

/** How a picked video is coming along: being fetched, attached as a file, or only linked. */
export type VideoChip = { state: "attached" | "linked" | "working"; text: string } | null;

const isSaveKey = (event: KeyboardEvent) =>
  event.key === "Enter" &&
  !event.repeat &&
  !event.nativeEvent.isComposing &&
  (event.metaKey || event.ctrlKey || event.target instanceof HTMLInputElement);

const errorId = (key: FieldKey) => `uicapsule-error-${key}`;

const Field = ({
  children,
  error,
  field,
}: {
  children: ReactNode;
  error?: string;
  field: FieldKey;
}) => (
  <UiField className="gap-1.5" data-invalid={error !== undefined}>
    {children}
    {error === undefined ? null : (
      <FieldError className="text-xs" id={errorId(field)}>
        {error}
      </FieldError>
    )}
  </UiField>
);

const Account = ({ session }: { session: Session | null }) => {
  if (session === null) {
    return <span>Checking your account…</span>;
  }

  if (session.state === "signed-in") {
    return <span title={session.email}>Saves to your references</span>;
  }

  if (session.state === "signed-out") {
    return (
      <span>
        <a
          className="text-foreground underline underline-offset-2"
          href={session.loginUrl}
          rel="noreferrer"
          target="_blank"
        >
          Sign in
        </a>{" "}
        to keep it, or just send it
      </span>
    );
  }

  return <span>{session.reason}</span>;
};

/** The modal that opens once a capture is taken: the screenshot, its name and note, Save. */
export const SaveDialog = ({
  busy,
  container,
  errors,
  initial,
  onCancel,
  onSubmit,
  problem,
  session,
  shot,
  video,
  where,
}: {
  busy: string | null;
  container: HTMLElement;
  errors: FieldErrors;
  initial: Fields;
  onCancel: () => void;
  onSubmit: (fields: Fields) => void;
  problem: string | null;
  session: Session | null;
  shot: { height: number; url: string; width: number };
  video: VideoChip;
  where: string;
}) => {
  const [fields, setFields] = useState(initial);
  const name = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      name.current?.select();
    });

    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);

  const bind = (key: FieldKey, label: string) => ({
    "aria-describedby": errors[key] === undefined ? undefined : errorId(key),
    "aria-invalid": errors[key] !== undefined,
    "aria-label": label,
    onChange: (event: { currentTarget: { value: string } }) => {
      const { value } = event.currentTarget;
      setFields((current) => ({ ...current, [key]: value }));
    },
    value: fields[key],
  });

  const signedIn = session?.state === "signed-in";
  const blocked = busy !== null || session === null || session.state === "unreachable";

  const submit = () => {
    if (!blocked) {
      onSubmit(fields);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!isSaveKey(event)) {
      return;
    }

    event.preventDefault();

    if (signedIn) {
      submit();
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onCancel();
        }
      }}
    >
      <DialogContent
        className="gap-4 sm:max-w-[440px]"
        container={container}
        initialFocus={name}
        onKeyDown={onKeyDown}
      >
        <DialogHeader>
          <DialogTitle>Save a component</DialogTitle>
        </DialogHeader>
        <div className="relative flex h-[200px] items-center justify-center overflow-hidden rounded-lg bg-muted p-3">
          <img
            alt="Captured area"
            className="block max-h-[176px] max-w-full rounded-sm"
            src={shot.url}
          />
          <Badge className="absolute bottom-2 left-2 bg-black/65 text-white tabular-nums">
            {Math.round(shot.width)} × {Math.round(shot.height)}
          </Badge>
          {video ? (
            <Badge className="absolute right-2 bottom-2 gap-1.5 bg-black/65 text-white">
              <span
                className="size-1.5 rounded-full bg-zinc-400 data-[state=attached]:bg-white data-[state=working]:animate-pulse data-[state=working]:bg-white"
                data-state={video.state}
              />
              {video.text}
            </Badge>
          ) : null}
        </div>
        <p className="-mt-2 truncate text-xs text-muted-foreground">{where}</p>
        <Field error={errors.name} field="name">
          <Input ref={name} placeholder="Name (optional)" {...bind("name", "Name")} />
        </Field>
        <Field error={errors.description} field="description">
          <Textarea
            className="min-h-21 resize-y"
            placeholder="Notes for your agent (optional): what moves, what it responds to."
            rows={3}
            {...bind("description", "Notes for your agent")}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field error={errors.authorName} field="authorName">
            <Input
              autoComplete="off"
              placeholder="Made by (optional)"
              {...bind("authorName", "Made by")}
            />
          </Field>
          <Field error={errors.authorUrl} field="authorUrl">
            <Input
              autoComplete="off"
              inputMode="url"
              placeholder="Their link (optional)"
              {...bind("authorUrl", "Their link")}
            />
          </Field>
        </div>
        {signedIn ? (
          <Field error={errors.tags} field="tags">
            <Input
              autoComplete="off"
              placeholder="Tags, comma separated: hover, onboarding"
              {...bind("tags", "Tags")}
            />
          </Field>
        ) : null}
        {session?.state === "signed-out" ? (
          <div className="grid grid-cols-2 gap-2">
            <Field error={errors.creditName} field="creditName">
              <Input
                autoComplete="name"
                placeholder="Your name (optional)"
                {...bind("creditName", "Your name")}
              />
            </Field>
            <Field error={errors.creditUrl} field="creditUrl">
              <Input
                autoComplete="url"
                inputMode="url"
                placeholder="Your link (optional)"
                {...bind("creditUrl", "Your link")}
              />
            </Field>
          </div>
        ) : null}
        {problem === null ? null : (
          <p className="text-sm text-destructive" role="alert">
            {problem}
          </p>
        )}
        <DialogFooter className="items-center border-t pt-3 sm:justify-between">
          <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground [&>span]:truncate">
            <Account session={session} />
            {signedIn ? (
              <kbd className="flex-none rounded border px-1.5 font-sans text-[11px]">↵</kbd>
            ) : null}
          </div>
          <div className="flex flex-none gap-1.5">
            <Button size="sm" variant="outline" onClick={onCancel}>
              Back
            </Button>
            <Button disabled={blocked} size="sm" onClick={submit}>
              {busy ?? (session?.state === "signed-out" ? "Send" : "Save")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
