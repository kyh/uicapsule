"use client";

import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import type { ReactNode } from "react";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import { saveReference } from "@repo/contract/reference/save-reference";
import { Button } from "@repo/ui/components/button";
import { toast } from "@repo/ui/components/toast";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";

import { authClient } from "#/lib/auth-client.ts";
import { siteConfig } from "#/lib/site-config.ts";
import { shareHref } from "#/lib/share-target.ts";
import type { SharedLink } from "#/lib/share-target.ts";
import { client } from "#/orpc/react.tsx";

import { Receipt } from "../request/receipt.tsx";
import type { Filed } from "../request/receipt.tsx";
import { getRandomReceiptArt } from "../request/receipt-art.tsx";

type ShareState =
  | { status: "ready" }
  | { status: "saving" }
  | { filed: Filed; status: "saved" }
  | { message: string; status: "failed" };

type ShareAction =
  | { type: "save" }
  | { filed: Filed; type: "saved" }
  | { message: string; type: "failed" };

const reduce = (state: ShareState, action: ShareAction) => {
  switch (action.type) {
    case "save": {
      return state.status === "ready" || state.status === "failed"
        ? ({ status: "saving" } satisfies ShareState)
        : state;
    }

    case "saved": {
      return { filed: action.filed, status: "saved" } satisfies ShareState;
    }

    case "failed": {
      return { message: action.message, status: "failed" } satisfies ShareState;
    }

    default: {
      return state;
    }
  }
};

const formatToday = () =>
  new Date().toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const SIGNED_OUT = "You're signed out now. Sign in to keep it in your references.";

const keepInAccount = async (link: SharedLink) => {
  const { existing, reference } = await client.reference.saveLink({
    description: link.note,
    name: link.named ? link.name : undefined,
    url: link.url,
  });

  return { existing, id: reference.id, kind: "open" } as const;
};

const UNDO_WINDOW_MS = 10_000;

const offerUndo = (id: string, leave: () => void) => {
  toast.success("Saved to your references", {
    action: {
      label: "Undo",
      onClick: () => {
        void (async () => {
          try {
            await client.reference.remove({ id });
            leave();
            toast("Removed from your references");
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Couldn't undo. Try again.");
          }
        })();
      },
    },
    duration: UNDO_WINDOW_MS,
  });
};

const fileRequest = async (link: SharedLink) => {
  const { id, saved } = await saveReference(
    { description: link.note, files: [], links: [link.url], name: link.name, tags: [] },
    { client },
  );

  if (saved.savedTo === "account") {
    return { existing: true, id: saved.reference.id, kind: "open" } as const;
  }

  return {
    filed: {
      art: getRandomReceiptArt(),
      attachments: 0,
      filedAt: formatToday(),
      id,
      links: 1,
      name: link.name,
      saved: { issueUrl: saved.issueUrl, to: "github" },
    } satisfies Filed,
    kind: "filed",
  } as const;
};

const unauthorizedSchema = z.object({ code: z.literal("UNAUTHORIZED") });

const failureOf = (error: Error) =>
  unauthorizedSchema.safeParse(error).success ? SIGNED_OUT : error.message;

const LinkCard = ({ link }: { link: SharedLink }) => (
  <div className="flex min-w-0 flex-col gap-1 rounded-md border p-4">
    <span className="truncate font-medium">{link.name}</span>
    <a
      href={link.url}
      target="_blank"
      rel="noreferrer"
      className="text-muted-foreground truncate text-xs hover:underline"
    >
      {link.url}
    </a>
    {link.note === "" ? null : (
      <p className="text-muted-foreground mt-2 line-clamp-4 text-sm">{link.note}</p>
    )}
  </div>
);

const ShareSave = ({ link, saveAtOnce }: { link: SharedLink; saveAtOnce: boolean }) => {
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const signedIn = session !== null && session !== undefined;
  const [state, dispatch] = useReducer(reduce, { status: "ready" });
  const started = useRef(false);

  const start = async ({ automatic }: { automatic: boolean }) => {
    if (state.status === "saving") {
      return;
    }

    dispatch({ type: "save" });
    window.history.replaceState(null, "", "/share");

    try {
      const result = signedIn ? await keepInAccount(link) : await fileRequest(link);

      if (result.kind === "open") {
        router.replace(`/ui/${referenceSlug(result.id)}`);

        if (automatic && !result.existing) {
          offerUndo(result.id, () => {
            router.replace("/");
          });
        }

        return;
      }

      dispatch({ filed: result.filed, type: "saved" });
    } catch (error) {
      dispatch({
        message: error instanceof Error ? failureOf(error) : "Couldn't save the link. Try again.",
        type: "failed",
      });
    }
  };

  const startAtOnce = useEffectEvent(() => {
    void start({ automatic: true });
  });

  useEffect(() => {
    if (saveAtOnce && signedIn && !started.current) {
      started.current = true;
      startAtOnce();
    }
  }, [saveAtOnce, signedIn]);

  let buttonLabel = signedIn ? "Save reference" : "File public request";

  if (state.status === "failed") {
    buttonLabel = "Try again";
  }

  const waiting =
    isPending || state.status === "saving" || (saveAtOnce && signedIn && state.status === "ready");

  return (
    <AnimatePresence mode="wait" initial={false}>
      {state.status === "saved" ? (
        <Receipt key="filed" filed={state.filed} />
      ) : (
        <motion.div
          key="share"
          exit={reducedMotion === true ? undefined : { filter: "blur(4px)", opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: "easeIn" }}
          className="flex max-w-xl flex-col gap-6"
        >
          <LinkCard link={link} />
          <p className="text-muted-foreground text-sm">
            {signedIn
              ? "It goes into your references, ready to build."
              : "You're signed out. Sign in to keep it in your references, or file it as a public request anyone can read on GitHub."}
          </p>
          {state.status === "failed" ? (
            <p role="alert" className="text-destructive text-sm">
              {state.message}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            {isPending || (signedIn && state.status !== "failed") ? null : (
              <Button
                nativeButton={false}
                render={<Link href={`/auth/login?next=${encodeURIComponent(shareHref(link))}`} />}
              >
                Sign in
              </Button>
            )}
            <Button
              variant={signedIn || isPending ? "default" : "outline"}
              loading={waiting}
              onClick={() => {
                void start({ automatic: false });
              }}
            >
              {buttonLabel}
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const Step = ({ children, title }: { children: ReactNode; title: string }) => (
  <section className="flex flex-col gap-2">
    <h2 className="font-medium">{title}</h2>
    <div className="text-muted-foreground flex flex-col gap-2 text-sm leading-relaxed">
      {children}
    </div>
  </section>
);

const ShareHelp = () => (
  <div className="flex max-w-xl flex-col gap-8">
    <p className="text-muted-foreground">
      Nothing came with this share. Send a link here from any app and it&apos;s saved to your
      references. Signed out, you can file it as a public request instead.
    </p>
    <Step title="Android, Chrome and Edge">
      <p>
        Install UICapsule from the browser menu (Install app, or Add to Home screen). It then shows
        up in the share sheet of X and every other app.
      </p>
    </Step>
    <Step title="iPhone and iPad">
      <p>
        Safari doesn&apos;t let web apps join the share sheet, so a Shortcut stands in. In
        Shortcuts, make a new shortcut, turn on Show in Share Sheet and let it receive URLs. Add URL
        Encode on the Shortcut Input, then Open URLs with this address and the encoded text right
        after it:
      </p>
      <code className="bg-muted text-foreground rounded px-2 py-1 text-xs break-all">
        {`${siteConfig.url}/share?url=`}
      </code>
      <p>
        Name it UICapsule. Sharing to it opens Safari, where you&apos;re signed in, and saves the
        link.
      </p>
    </Step>
    <Step title="On a computer">
      <p>
        The{" "}
        <Link href="/install/extension" className="text-foreground underline">
          browser extension
        </Link>{" "}
        saves a page, or one element on it, from the toolbar.
      </p>
    </Step>
  </div>
);

export const ShareView = ({ link, saveAtOnce }: { link: SharedLink | null; saveAtOnce: boolean }) =>
  link === null ? <ShareHelp /> : <ShareSave link={link} saveAtOnce={saveAtOnce} />;
