import { useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { Check, Plus, Search, Sparkles, Tag as TagIcon } from "lucide-react";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { Logo } from "@repo/ui/components/logo";
import { Popover, PopoverContent } from "@repo/ui/components/popover";
import { toast } from "@repo/ui/components/toast";
import type { z } from "zod";

import { linkResultSchema, sessionSchema, tagsResultSchema } from "../messages.ts";
import type { LinkResult, Session, Tag, WorkerRequest } from "../messages.ts";
import { initialPosts, optionTag, postsReducer, savedTitle, saveOptions } from "./posts-state.ts";
import type { PostsState, Run, SaveOption } from "./posts-state.ts";
import { hasPostButtons, pagePostTarget, postAt } from "./sites.ts";
import type { PostTarget } from "./sites.ts";

const BUTTON = 32;
const INSET = 10;
const HIDE_AFTER_MS = 250;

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

const forgetTags = () => {
  known.tags = null;
};

const signIn = async () => {
  const session = await ask({ type: "session" }, sessionSchema).catch(() => null);

  if (session?.state === "signed-out") {
    window.open(session.loginUrl, "_blank", "noopener");
  }
};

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
    <Button
      aria-label={saved ? "Saved to UICapsule" : "Save to UICapsule"}
      className="fixed animate-in duration-150 fade-in-0 zoom-in-75 [&_svg]:size-5"
      ref={ref}
      size="icon-sm"
      title={saved ? "Saved to UICapsule" : "Save to UICapsule"}
      variant={saved ? "default" : "outline"}
      onClick={(event) => {
        event.preventDefault();
        onPick();
      }}
    >
      {saved ? <Check strokeWidth={2.4} /> : <Logo />}
    </Button>
  );
};

const THUMB =
  "grid size-[22px] flex-none place-items-center overflow-hidden rounded-[5px] bg-muted text-muted-foreground [&_svg]:size-[13px]";

const Thumb = ({ option }: { option: SaveOption }) => {
  if (option.kind === "auto") {
    return (
      <span className={THUMB}>
        <Sparkles />
      </span>
    );
  }

  if (option.kind === "create") {
    return (
      <span className={THUMB}>
        <Plus />
      </span>
    );
  }

  return (
    <span className={THUMB}>
      {option.tag.preview === null ? (
        <TagIcon />
      ) : (
        <img alt="" className="size-full object-cover" src={option.tag.preview} />
      )}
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

const TOP_RIGHT = {
  getBoundingClientRect: () => new DOMRect(window.innerWidth - 16, 16, 0, 0),
};

const Panel = ({
  children,
  container,
  initialFocus,
  onClose,
}: {
  children: ReactNode;
  container: HTMLElement;
  initialFocus?: RefObject<HTMLInputElement | null>;
  onClose: () => void;
}) => (
  <Popover
    open
    onOpenChange={(open) => {
      if (!open) {
        onClose();
      }
    }}
  >
    <PopoverContent
      align="end"
      anchor={TOP_RIGHT}
      aria-label="Save to UICapsule"
      className="max-h-[min(420px,calc(100vh-32px))] w-70 gap-0 overflow-hidden p-0 text-[13px] leading-[18px]"
      container={container}
      initialFocus={initialFocus}
      sideOffset={0}
    >
      {children}
    </PopoverContent>
  </Popover>
);

const Picker = ({
  container,
  dispatch,
  onPick,
  state,
}: {
  container: HTMLElement;
  dispatch: (event: Parameters<typeof postsReducer>[1]) => void;
  onPick: (tag: string | null) => void;
  state: Extract<PostsState, { kind: "picking" }>;
}) => {
  const search = useRef<HTMLInputElement>(null);
  const { session } = state;
  const options = saveOptions(state.tags ?? [], state.query);

  const close = () => {
    dispatch({ type: "close" });
  };

  if (session?.state === "signed-out") {
    return (
      <Panel container={container} onClose={close}>
        <div className="flex flex-col gap-2.5 p-3">
          <p className="text-muted-foreground">Sign in to keep posts in your references.</p>
          <a
            className={buttonVariants({ size: "sm" })}
            href={session.loginUrl}
            rel="noreferrer"
            target="_blank"
          >
            Sign in
          </a>
        </div>
      </Panel>
    );
  }

  if (session?.state === "unreachable") {
    return (
      <Panel container={container} onClose={close}>
        <div className="px-3 py-2.5 text-muted-foreground">{session.reason}</div>
      </Panel>
    );
  }

  return (
    <Panel container={container} initialFocus={search} onClose={close}>
      <label className="flex h-11 flex-none items-center gap-2.5 border-b px-3 text-muted-foreground">
        <Search className="h-[15px] w-[22px] flex-none" />
        <Input
          aria-label="Find or make a tag"
          className="h-auto flex-1 rounded-none border-0 bg-transparent px-0 text-[13px] text-foreground shadow-none focus-visible:ring-0 md:text-[13px] dark:bg-transparent"
          placeholder="Search"
          ref={search}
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
              close();
            }
          }}
        />
      </label>
      <div className="min-h-0 flex-1 overscroll-contain overflow-y-auto p-1">
        {state.tags === null ? (
          <div className="px-3 py-2.5 text-muted-foreground">Loading tags…</div>
        ) : null}
        {options.map((option, index) => (
          <button
            className="flex h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-md px-2 text-left outline-none disabled:cursor-default disabled:opacity-50 data-active:bg-accent"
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
            <span className="min-w-0 flex-1 truncate">{optionLabel(option)}</span>
            {option.kind === "tag" ? (
              <span className="text-xs text-muted-foreground tabular-nums">{option.tag.count}</span>
            ) : null}
          </button>
        ))}
      </div>
      <div className="flex-none truncate border-t px-3 py-2 text-xs text-muted-foreground">
        {session?.state === "signed-in" ? `Saving as ${session.email}` : "Checking…"}
      </div>
    </Panel>
  );
};

/**
 * Saving a post in one click, the way marked.dev's extension does: a button over the media of the
 * post the pointer is on (X, Pinterest), or the toolbar icon on a Dribbble shot (each one counted in `pageAsks`), opens
 * "Save to" top right; a tag there (or "Auto tags") saves the post's link and what the page shows
 * of it, then the site's own toast says where it went, with Open.
 */
export const PostsApp = ({
  container,
  host,
  pageAsks,
}: {
  container: HTMLElement;
  host: Element;
  pageAsks: number;
}) => {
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

  const save = async (target: PostTarget, tag: string | null) => {
    const where = tag === null ? "" : ` to ${tag}`;
    const id = toast.loading(`Saving${where}…`);

    const result = await saveLink({
      post: target.read() ?? undefined,
      tag,
      type: "saveLink",
      url: target.url,
    });

    if (result.ok) {
      forgetTags();
      setSaved((current) => new Set([...current, target.url]));
      toast.success(savedTitle(tag, result.outcome), {
        action: {
          label: "Open",
          onClick: () => {
            window.open(result.url, "_blank", "noopener");
          },
        },
        id,
      });

      return;
    }

    toast.error(`Couldn't save${where}`, {
      action: {
        label: result.signedOut ? "Sign in" : "Try again",
        onClick: () => {
          void (result.signedOut ? signIn() : save(target, tag));
        },
      },
      description: result.reason,
      id,
    });
  };

  const pick = (tag: string | null) => {
    if (state.kind === "picking") {
      dispatch({ type: "close" });
      void save(state.target, tag);
    }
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
        <Picker container={container} dispatch={dispatch} state={state} onPick={pick} />
      ) : null}
    </>
  );
};
