import { useEffect, useEffectEvent, useState } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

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

const selectOnMount = (input: HTMLInputElement | null) => {
  input?.focus();
  input?.select();
};

const isSaveKey = (event: KeyboardEvent) =>
  event.key === "Enter" &&
  !event.repeat &&
  !event.isComposing &&
  (event.metaKey || event.ctrlKey || event.composedPath()[0] instanceof HTMLInputElement);

const Field = ({ children, error }: { children: ReactNode; error?: string }) => (
  <label className="field" data-invalid={error === undefined ? undefined : ""}>
    {children}
    {error === undefined ? null : <span className="error">{error}</span>}
  </label>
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
        <a href={session.loginUrl} rel="noreferrer" target="_blank">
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

  const bind = (key: FieldKey) => ({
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

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (isSaveKey(event)) {
      if (signedIn) {
        submit();
      }
    } else if (event.key === "Escape") {
      onCancel();
    } else {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      onKey(event);
    };

    window.addEventListener("keydown", listener, { capture: true });

    return () => {
      window.removeEventListener("keydown", listener, { capture: true });
    };
  }, []);

  return (
    <div>
      <div className="backdrop" />
      <dialog open aria-labelledby="uicapsule-title" className="dialog">
        <div className="dialog-head">
          <h2 className="dialog-title" id="uicapsule-title">
            Save a component
          </h2>
          <button
            aria-label="Back to the page"
            className="icon-btn"
            type="button"
            onClick={onCancel}
          >
            <X size={16} strokeWidth={1.8} />
          </button>
        </div>
        <div className="preview">
          <img alt="Captured area" className="shot" src={shot.url} />
          <span className="badge">
            {Math.round(shot.width)} × {Math.round(shot.height)}
          </span>
          {video ? (
            <span className="chip" data-state={video.state}>
              <span className="chip-dot" />
              <span>{video.text}</span>
            </span>
          ) : null}
        </div>
        <p className="where">{where}</p>
        <Field error={errors.name}>
          <input
            ref={selectOnMount}
            aria-label="Name"
            placeholder="Name (optional)"
            {...bind("name")}
          />
        </Field>
        <Field error={errors.description}>
          <textarea
            placeholder="Notes for your agent (optional): what moves, what it responds to."
            rows={3}
            {...bind("description")}
          />
        </Field>
        <div className="field-row">
          <Field error={errors.authorName}>
            <input autoComplete="off" placeholder="Made by (optional)" {...bind("authorName")} />
          </Field>
          <Field error={errors.authorUrl}>
            <input
              autoComplete="off"
              inputMode="url"
              placeholder="Their link (optional)"
              {...bind("authorUrl")}
            />
          </Field>
        </div>
        {signedIn ? (
          <Field error={errors.tags}>
            <input
              autoComplete="off"
              placeholder="Tags, comma separated: hover, onboarding"
              {...bind("tags")}
            />
          </Field>
        ) : null}
        {session?.state === "signed-out" ? (
          <div className="field-row">
            <Field error={errors.creditName}>
              <input
                autoComplete="name"
                placeholder="Your name (optional)"
                {...bind("creditName")}
              />
            </Field>
            <Field error={errors.creditUrl}>
              <input
                autoComplete="url"
                inputMode="url"
                placeholder="Your link (optional)"
                {...bind("creditUrl")}
              />
            </Field>
          </div>
        ) : null}
        {problem === null ? null : (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        <div className="dialog-foot">
          <div className="leading">
            <Account session={session} />
            {signedIn ? <kbd>↵</kbd> : null}
          </div>
          <div className="buttons">
            <button className="btn" type="button" onClick={onCancel}>
              Back
            </button>
            <button
              className="btn"
              data-primary=""
              disabled={blocked}
              type="button"
              onClick={submit}
            >
              {busy ?? (session?.state === "signed-out" ? "Send" : "Save")}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};
