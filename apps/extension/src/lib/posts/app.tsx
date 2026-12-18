import { useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import { Check, Plus, Search, Sparkles, Tag as TagIcon } from "lucide-react";
import { Logo } from "@repo/ui/components/logo";
import type { z } from "zod";

import { linkResultSchema, sessionSchema, tagsResultSchema } from "../messages.ts";
import type { LinkResult, Session, Tag, WorkerRequest } from "../messages.ts";
import { initialPosts, optionTag, postsReducer, saveOptions } from "./posts-state.ts";
import type { PostsState, Run, SaveOption } from "./posts-state.ts";
import { hasPostButtons, pagePostTarget, postAt } from "./sites.ts";
import type { PostTarget } from "./sites.ts";

const BUTTON = 32;
const INSET = 10;
const HIDE_AFTER_MS = 250;
const SAVED_MS = 4000;

const ask = async <T extends z.ZodType>(request: WorkerRequest, schema: T) =>
  schema.parse(await browser.runtime.sendMessage(request));

const saveLink = async (request: Extract<WorkerRequest, { type: "saveLink" }>) => {
  try {
    return await ask(request, linkResultSchema);
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "Something went wrong. Try again.",
      signedOut: false,
    } satisfies LinkResult;
  }
};

interface Known {
  session: Session | null;
  tags: Tag[] | null;
}

const known: Known = { session: null, tags: null };

const visibleBox = (media: Element[]) => {
  const boxes = media.flatMap((element) => {
    const box = element.isConnected ? element.getBoundingClientRect() : null;

    return box !== null && box.width > 0 && box.height > 0 ? [box] : [];
  });

  if (boxes.length === 0) {
    return null;
  }

  const top = Math.min(...boxes.map((box) => box.top));
  const right = Math.max(...boxes.map((box) => box.right));
  const bottom = Math.max(...boxes.map((box) => box.bottom));

  return bottom < BUTTON + INSET || top > window.innerHeight ? null : { bottom, right, top };
};

const useHoveredPost = (host: Element) => {
  const [target, setTarget] = useState<PostTarget | null>(null);

  useEffect(() => {
    const enabled = hasPostButtons();
    let hide: ReturnType<typeof setTimeout> | undefined;
    let current: PostTarget | null = null;

    const onOver = (event: PointerEvent) => {
      if (event.composedPath().includes(host)) {
        clearTimeout(hide);

        return;
      }

      const found = event.target instanceof Element ? postAt(event.target) : null;

      if (found !== null) {
        clearTimeout(hide);

        if (found.url !== current?.url) {
          current = found;
          setTarget(found);
        }

        return;
      }

      clearTimeout(hide);
      hide = setTimeout(() => {
        current = null;
        setTarget(null);
      }, HIDE_AFTER_MS);
    };

    if (enabled) {
      document.addEventListener("pointerover", onOver, { passive: true });
    }

    return () => {
      clearTimeout(hide);
      document.removeEventListener("pointerover", onOver);
    };
  }, [host]);

  return target;
};

const PostButton = ({
  onPick,
  saved,
  target,
}: {
  onPick: () => void;
  saved: boolean;
  target: PostTarget;
}) => {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let frame = 0;

    const place = () => {
      const button = ref.current;
      const box = visibleBox(target.media);

      if (button !== null) {
        if (box === null) {
          button.style.visibility = "hidden";
        } else {
          const top = Math.min(Math.max(box.top, 0) + INSET, box.bottom - BUTTON - INSET);

          button.style.visibility = "";
          button.style.left = `${box.right - BUTTON - INSET}px`;
          button.style.top = `${top}px`;
        }
      }

      frame = requestAnimationFrame(place);
    };

    place();

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [target]);

  return (
    <button
      aria-label={saved ? "Saved to UICapsule" : "Save to UICapsule"}
      className="post-btn"
      data-saved={saved ? "" : undefined}
      ref={ref}
      title={saved ? "Saved to UICapsule" : "Save to UICapsule"}
      type="button"
      onClick={(event) => {
        event.preventDefault();
        onPick();
      }}
    >
      {saved ? <Check strokeWidth={2.4} /> : <Logo />}
    </button>
  );
};

const Thumb = ({ option }: { option: SaveOption }) => {
  if (option.kind === "auto") {
    return (
      <span className="thumb">
        <Sparkles />
      </span>
    );
  }

  if (option.kind === "create") {
    return (
      <span className="thumb">
        <Plus />
      </span>
    );
  }

  return (
    <span className="thumb">
      {option.tag.preview === null ? <TagIcon /> : <img alt="" src={option.tag.preview} />}
    </span>
  );
};

const optionLabel = (option: SaveOption) => {
  if (option.kind === "auto") {
    return "Auto tags";
  }

  return option.kind === "tag" ? option.tag.name : `New tag “${option.name}”`;
};

const scrollIntoView = (node: HTMLButtonElement | null) => {
  node?.scrollIntoView({ behavior: "instant", block: "nearest" });
};

const Picker = ({
  dispatch,
  onPick,
  state,
}: {
  dispatch: (event: Parameters<typeof postsReducer>[1]) => void;
  onPick: (tag: string | null) => void;
  state: Extract<PostsState, { kind: "picking" }>;
}) => {
  const { session } = state;
  const options = saveOptions(state.tags ?? [], state.query);

  if (session?.state === "signed-out") {
    return (
      <dialog aria-label="Save to UICapsule" className="panel" open>
        <div className="panel-label">Save to UICapsule</div>
        <div className="panel-signin">
          <p>Sign in to keep posts in your references.</p>
          <a href={session.loginUrl} rel="noreferrer" target="_blank">
            Sign in
          </a>
        </div>
      </dialog>
    );
  }

  if (session?.state === "unreachable") {
    return (
      <dialog aria-label="Save to UICapsule" className="panel" open>
        <div className="panel-label">Save to</div>
        <div className="panel-empty">{session.reason}</div>
      </dialog>
    );
  }

  return (
    <dialog aria-label="Save to UICapsule" className="panel" open>
      <div className="panel-label">Save to</div>
      <label className="panel-search">
        <Search />
        <input
          aria-label="Find or make a tag"
          autoFocus
          placeholder="Search"
          value={state.query}
          onChange={(event) => {
            dispatch({ query: event.currentTarget.value, type: "query" });
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              dispatch({ by: event.key === "ArrowDown" ? 1 : -1, type: "move" });
            } else if (event.key === "Enter") {
              event.preventDefault();
              const option = options[state.active];

              if (option !== undefined && session?.state === "signed-in") {
                onPick(optionTag(option));
              }
            } else if (event.key === "Escape") {
              dispatch({ type: "close" });
            }
          }}
        />
      </label>
      <div className="panel-list">
        {state.tags === null ? <div className="panel-empty">Loading tags…</div> : null}
        {options.map((option, index) => (
          <button
            className="panel-row"
            data-active={index === state.active ? "" : undefined}
            disabled={session?.state !== "signed-in"}
            key={option.kind === "tag" ? option.tag.name : option.kind}
            ref={index === state.active ? scrollIntoView : undefined}
            type="button"
            onClick={() => {
              onPick(optionTag(option));
            }}
            onPointerMove={() => {
              if (index !== state.active) {
                dispatch({ index, type: "point" });
              }
            }}
          >
            <Thumb option={option} />
            <span className="name">{optionLabel(option)}</span>
            {option.kind === "tag" ? <span className="count">{option.tag.count}</span> : null}
          </button>
        ))}
      </div>
      <div className="panel-foot">
        <span>{session?.state === "signed-in" ? `Saving as ${session.email}` : "Checking…"}</span>
      </div>
    </dialog>
  );
};

const savedTitle = (state: Extract<PostsState, { kind: "saved" }>) => {
  const { outcome } = state.result;

  if (state.tag === null) {
    return outcome === "saved" ? "Saved" : "Already saved";
  }

  if (outcome === "saved") {
    return `Saved to ${state.tag}`;
  }

  return outcome === "added" ? `Added to ${state.tag}` : `Already in ${state.tag}`;
};

const Status = ({
  onClose,
  onRetry,
  state,
}: {
  onClose: () => void;
  onRetry: () => void;
  state: Exclude<PostsState, { kind: "closed" | "picking" }>;
}) => {
  const [hovered, setHovered] = useState(false);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const timer =
      state.kind === "saved" && !hovered
        ? setTimeout(() => {
            close();
          }, SAVED_MS)
        : undefined;

    return () => {
      clearTimeout(timer);
    };
  }, [hovered, state.kind]);

  const where = state.tag === null ? "" : ` to ${state.tag}`;

  return (
    <output
      className="panel status"
      data-tone={{ failed: "error", saved: undefined, saving: "busy" }[state.kind]}
      onPointerEnter={() => {
        setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
      }}
    >
      <span className="status-icon">
        {state.kind === "saved" ? <Check strokeWidth={2.4} /> : null}
        {state.kind === "failed" ? "!" : null}
      </span>
      <span className="status-body">
        <span className="status-title">
          {state.kind === "saving" ? `Saving${where}…` : null}
          {state.kind === "saved" ? savedTitle(state) : null}
          {state.kind === "failed" ? `Couldn't save${where}` : null}
        </span>
        <span className="status-text">
          {state.kind === "saving" ? "UICapsule references" : null}
          {state.kind === "saved" ? state.result.name : null}
          {state.kind === "failed" ? state.reason : null}
        </span>
      </span>
      {state.kind === "saved" ? (
        <a className="status-action" href={state.result.url} rel="noreferrer" target="_blank">
          Open
        </a>
      ) : null}
      {state.kind === "failed" ? (
        <button className="status-action" type="button" onClick={onRetry}>
          {state.signedOut ? "Sign in" : "Try again"}
        </button>
      ) : null}
    </output>
  );
};

/**
 * Saving a post in one click, the way marked.dev's extension does: a button over the media of the
 * post the pointer is on (X, Pinterest), or the toolbar icon on a Dribbble shot (each one counted in `pageAsks`), opens
 * "Save to" top right; a tag there (or "Auto tags") saves the post's link and what the page shows
 * of it, then the same corner says where it went, with Open.
 */
export const PostsApp = ({ host, pageAsks }: { host: Element; pageAsks: number }) => {
  const [state, dispatch] = useReducer(postsReducer, initialPosts);
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set());
  const hovered = useHoveredPost(host);

  const load = async (run: Run) => {
    if (known.session !== null) {
      dispatch({ run, session: known.session, type: "session" });
    }

    if (known.tags !== null) {
      dispatch({ run, tags: known.tags, type: "tags" });
    }

    const session = await ask({ type: "session" }, sessionSchema).catch(
      () => ({ reason: "Couldn't reach UICapsule.", state: "unreachable" }) satisfies Session,
    );

    known.session = session;
    dispatch({ run, session, type: "session" });

    if (session.state === "signed-in") {
      const tags = await ask({ type: "tags" }, tagsResultSchema).catch(() => null);

      known.tags = tags?.ok === true ? tags.tags : (known.tags ?? []);
      dispatch({ run, tags: known.tags, type: "tags" });
    }
  };

  const open = (target: PostTarget) => {
    const run = Symbol("save-to");

    dispatch({ run, target, type: "open" });
    void load(run);
  };

  const pick = async (tag: string | null) => {
    if (state.kind !== "picking" && state.kind !== "failed") {
      return;
    }

    const { run, target } = state;

    dispatch({ tag, type: "pick" });

    const result = await saveLink({
      post: target.read() ?? undefined,
      tag,
      type: "saveLink",
      url: target.url,
    });

    if (result.ok) {
      known.tags = null;
      setSaved((current) => new Set([...current, target.url]));
    }

    dispatch({ result, run, type: "result" });
  };

  const openPage = useEffectEvent(() => {
    const target = pagePostTarget();

    if (target !== null) {
      open(target);
    }
  });

  useEffect(() => {
    if (pageAsks > 0) {
      openPage();
    }
  }, [pageAsks]);

  const picking = state.kind === "picking";

  const relook = useEffectEvent(() => {
    if (state.kind === "picking") {
      void load(state.run);
    }
  });

  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      if (!event.composedPath().includes(host)) {
        dispatch({ type: "close" });
      }
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dispatch({ type: "close" });
      }
    };

    const onFocus = () => {
      relook();
    };

    if (picking) {
      document.addEventListener("pointerdown", onDown, true);
      window.addEventListener("keydown", onKey, true);
      window.addEventListener("focus", onFocus);
    }

    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("focus", onFocus);
    };
  }, [host, picking]);

  const retry = async () => {
    if (state.kind !== "failed") {
      return;
    }

    if (state.signedOut) {
      const session = await ask({ type: "session" }, sessionSchema).catch(() => null);

      if (session?.state === "signed-out") {
        window.open(session.loginUrl, "_blank", "noopener");
      }

      return;
    }

    await pick(state.tag);
  };

  return (
    <>
      {hovered === null || state.kind === "picking" ? null : (
        <PostButton
          saved={saved.has(hovered.url)}
          target={hovered}
          onPick={() => {
            open(hovered);
          }}
        />
      )}
      {state.kind === "picking" ? (
        <Picker
          dispatch={dispatch}
          state={state}
          onPick={(tag) => {
            void pick(tag);
          }}
        />
      ) : null}
      {state.kind === "saving" || state.kind === "saved" || state.kind === "failed" ? (
        <Status
          key={state.kind}
          state={state}
          onClose={() => {
            dispatch({ type: "close" });
          }}
          onRetry={() => {
            void retry();
          }}
        />
      ) : null}
    </>
  );
};
