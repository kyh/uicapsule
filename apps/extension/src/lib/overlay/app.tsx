import { Key } from "@repo/inspector/key";
import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import { flushSync } from "react-dom";
import { ArrowUp } from "lucide-react";
import { toast } from "@repo/ui/components/toast";
import { AnnotationLayer, marksBox } from "@repo/inspector/annotation-layer";
import { CaptureBar } from "@repo/inspector/capture-bar";
import { labelFor } from "@repo/inspector/element";
import { ElementPicker } from "@repo/inspector/element-picker";
import { Inspector } from "@repo/inspector/inspector-root";
import { unionRect } from "@repo/inspector/geometry";
import { selectionBox, visiblePart } from "@repo/inspector/selection";
import type { Selection } from "@repo/inspector/selection";
import { useAnnotations } from "@repo/inspector/use-annotations";
import { useCaptureBar } from "@repo/inspector/use-capture-bar";

import { decodeFile } from "../encoding.ts";
import { capturePage } from "../page.ts";
import { isPostElement, postElement } from "../sources/capture-post.ts";
import type { OverlayStart } from "../messages.ts";
import { initialOverlay, isDoneWith, reduceOverlay } from "./overlay-state.ts";
import type { Run } from "./overlay-state.ts";
import { SaveDialog } from "./save-dialog.tsx";
import type { Fields } from "./save-dialog.tsx";
import {
  attachVideo,
  captureRect,
  checkSession,
  draftFor,
  initialFields,
  mediaFor,
  postFor,
  postSavedTitle,
  saveDraft,
  savePost,
  whereFor,
} from "./save-flow.ts";
import type { Picked } from "./save-flow.ts";

const nextFrame = async () => {
  const frame = Promise.withResolvers<null>();

  requestAnimationFrame(() => {
    frame.resolve(null);
  });

  await frame.promise;
};

const initialSelection = (start: OverlayStart) => {
  if (start.tool === "visible") {
    return { kind: "visible" } satisfies Selection;
  }

  if (start.tool === "page") {
    return { kind: "page" } satisfies Selection;
  }

  const element =
    start.tool === "media" && start.src !== undefined ? mediaFor(start.src) : undefined;

  if (element) {
    element.scrollIntoView({ block: "nearest", inline: "nearest" });

    return { element, kind: "element" } satisfies Selection;
  }

  return start.tool === "media" ? ({ kind: "visible" } satisfies Selection) : null;
};

const pickLabel = (element: Element) => (isPostElement(element) ? "Post" : labelFor(element));

const pickedFrom = (selection: Selection, rect: Picked["rect"]) => {
  if (selection.kind === "element") {
    return {
      element: selection.element,
      label: pickLabel(selection.element),
      rect,
    } satisfies Picked;
  }

  const labels = { area: "Area", page: "Full page", visible: "Visible area" } as const;

  return { label: labels[selection.kind], rect } satisfies Picked;
};

const shotRect = (selection: Selection, marks: Element | null) => {
  if (selection.kind === "page") {
    return { height: document.documentElement.scrollHeight, width: window.innerWidth, x: 0, y: 0 };
  }

  const box = selectionBox(selection);
  const drawn = marks ? marksBox(marks) : null;

  return visiblePart(drawn ? unionRect(box, drawn) : box);
};

const shootRect = async (rect: Picked["rect"]) => {
  const result = await captureRect(rect);

  return result.ok ? ({ file: result.file, ok: true, rect } as const) : result;
};

const shootPage = async () => {
  try {
    const page = await capturePage(document.querySelector("uicapsule-capture"));

    return { file: page.file, ok: true, rect: page.rect } as const;
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "Couldn't capture the page.",
    } as const;
  }
};

/**
 * The extension's overlay: the inspect bar over the page, then the save dialog over a capture of
 * the selection with its annotations, then a toast. Closing before saving keeps nothing.
 */
export const OverlayApp = ({
  container,
  onClose,
  start,
}: {
  container: HTMLElement;
  onClose: () => void;
  start: OverlayStart;
}) => {
  const [phase, dispatch] = useReducer(reduceOverlay, initialOverlay);
  const latest = useRef(phase);
  const marks = useRef<HTMLDivElement>(null);
  const editing = phase.kind === "editing";
  const annotations = useAnnotations(editing);
  const shotUrl = phase.kind === "dialog" ? phase.url : null;

  const capture = useCaptureBar({
    annotations,
    fullPage: true,
    initialSelection: () => initialSelection(start),
    keys: editing,
    onClose,
    onSubmit: (selection) => {
      void request(selection);
    },
  });

  useEffect(
    () => () => {
      if (shotUrl !== null) {
        URL.revokeObjectURL(shotUrl);
      }
    },
    [shotUrl],
  );

  useEffect(() => {
    latest.current = phase;
  }, [phase]);

  const closeAfter = (run: Run) => {
    if (isDoneWith(latest.current, run)) {
      onClose();
    }
  };

  const refreshSession = async (run: Run) => {
    dispatch({ run, session: await checkSession(), type: "session" });
  };

  const request = async (selection: Selection | null) => {
    const target = selection ?? ({ kind: "visible" } satisfies Selection);
    const rect = shotRect(target, marks.current);

    if (!editing) {
      return;
    }

    if (!rect) {
      toast.error("Nothing visible to capture", {
        description: "Scroll it into view, then try again.",
      });

      return;
    }

    const run = Symbol("capture");
    flushSync(() => {
      dispatch({ page: target.kind === "page", run, type: "capture" });
    });
    await nextFrame();
    await nextFrame();

    const result = target.kind === "page" ? await shootPage() : await shootRect(rect);

    if (!result.ok) {
      dispatch({ run, type: "capture-failed" });
      toast.error("Couldn’t capture this", { description: result.reason });

      return;
    }

    const picked = pickedFrom(target, result.rect);

    dispatch({
      initial: initialFields(picked),
      picked,
      run,
      shot: result.file,
      type: "captured",
      url: URL.createObjectURL(decodeFile(result.file)),
    });

    void refreshSession(run);

    const video = await attachVideo(picked.element, (chip) => {
      dispatch({ chip, run, type: "video-progress" });
    });

    dispatch({ links: video.links, run, type: "video-done", video: video.video });
  };

  const recheckSession = useEffectEvent(() => {
    if (phase.kind === "dialog" && phase.session?.state !== "signed-in") {
      void refreshSession(phase.run);
    }
  });

  useEffect(() => {
    const listener = () => {
      recheckSession();
    };

    window.addEventListener("focus", listener);

    return () => {
      window.removeEventListener("focus", listener);
    };
  }, []);

  const submit = async (fields: Fields) => {
    if (phase.kind !== "dialog" || phase.busy !== null) {
      return;
    }

    const { run } = phase;
    dispatch({ run, type: "saving" });

    const { draft, errors, ok } = await draftFor(
      fields,
      phase.picked,
      phase.links,
      phase.session?.state === "signed-in",
    );

    if (!ok) {
      dispatch({ errors, run, type: "invalid" });

      return;
    }

    const post = phase.session?.state === "signed-in" ? postFor(phase.picked) : undefined;

    if (post !== undefined) {
      const kept = await savePost(draft, post);

      if (!kept.ok) {
        dispatch({ problem: kept.reason, run, type: "save-failed" });

        if (kept.signedOut) {
          void refreshSession(run);
        }

        return;
      }

      dispatch({ run, type: "saved" });
      toast.success(postSavedTitle(kept.outcome), {
        action: {
          label: "Open",
          onClick: () => {
            window.open(kept.url, "_blank", "noopener");
          },
        },
        onRemove: () => {
          closeAfter(run);
        },
      });

      return;
    }

    const saved = await saveDraft(draft, phase.video ? [phase.shot, phase.video] : [phase.shot]);

    if (!saved.ok) {
      dispatch({ problem: saved.reason, run, type: "save-failed" });

      if (saved.signedOut) {
        void refreshSession(run);
      }

      return;
    }

    dispatch({ run, type: "saved" });
    toast.success(saved.savedTo === "account" ? "Saved to your references" : "Filed as a request", {
      onRemove: () => {
        closeAfter(run);
      },
    });
  };

  return (
    <Inspector capturing={phase.kind === "capturing"}>
      {phase.kind === "done" ? null : (
        <>
          <ElementPicker
            active={editing && capture.tool === "inspect"}
            hint={
              <>
                Click an element or drag an area. <Key>Esc</Key> to close.
              </>
            }
            labelFor={pickLabel}
            snap={postElement}
            {...capture.picker}
          />
          {phase.kind === "capturing" && phase.page ? null : (
            <AnnotationLayer
              ref={marks}
              state={annotations}
              tool={editing && capture.tool !== "inspect" ? capture.tool : null}
            />
          )}
        </>
      )}
      {editing || phase.kind === "capturing" ? (
        <CaptureBar
          action={{
            icon: <ArrowUp />,
            label: "Save",
            onPress: () => {
              void request(capture.selection);
            },
          }}
          {...capture.bar}
        />
      ) : null}
      {phase.kind === "dialog" ? (
        <SaveDialog
          busy={phase.busy}
          container={container}
          errors={phase.errors}
          initial={phase.initial}
          problem={phase.problem}
          session={phase.session}
          shot={{
            height: phase.picked.rect.height,
            url: phase.url,
            width: phase.picked.rect.width,
          }}
          video={phase.videoChip}
          where={whereFor(phase.picked)}
          onCancel={() => {
            dispatch({ type: "cancel" });
          }}
          onSubmit={(fields) => {
            void submit(fields);
          }}
        />
      ) : null}
    </Inspector>
  );
};
