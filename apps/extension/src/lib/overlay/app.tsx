import { useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowUp } from "lucide-react";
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
import type { OverlayStart } from "../messages.ts";
import { initialOverlay, reduceOverlay } from "./overlay-state.ts";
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
  saveDraft,
} from "./save-flow.ts";
import type { Picked } from "./save-flow.ts";
import { Toast } from "./toast.tsx";
import type { ToastData } from "./toast.tsx";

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

const pickedFrom = (selection: Selection, rect: Picked["rect"]) => {
  if (selection.kind === "element") {
    return {
      element: selection.element,
      label: labelFor(selection.element),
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
export const OverlayApp = ({ onClose, start }: { onClose: () => void; start: OverlayStart }) => {
  const [phase, dispatch] = useReducer(reduceOverlay, initialOverlay);
  const [toast, setToast] = useState<ToastData | null>(null);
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
      setToast({
        text: "Scroll it into view, then try again.",
        title: "Nothing visible to capture",
        tone: "error",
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
      setToast({ text: result.reason, title: "Couldn't capture this", tone: "error" });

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

    const saved = await saveDraft(draft, phase.video ? [phase.shot, phase.video] : [phase.shot]);

    if (!saved.ok) {
      dispatch({ problem: saved.reason, run, type: "save-failed" });

      if (saved.signedOut) {
        void refreshSession(run);
      }

      return;
    }

    dispatch({ run, type: "saved" });
    setToast(
      saved.savedTo === "account"
        ? {
            text: "Build it from your references, or ask your agent: “build my latest UICapsule reference”.",
            title: "Saved to your references",
          }
        : {
            text: "If it's picked up, it's built into the gallery.",
            title: "Filed as a request",
          },
    );
  };

  return (
    <Inspector capturing={phase.kind === "capturing"}>
      {phase.kind === "done" ? null : (
        <>
          <ElementPicker
            active={editing && capture.tool === "inspect"}
            hint={
              <>
                Click an element or drag an area. <kbd>Esc</kbd> to close.
              </>
            }
            labelFor={labelFor}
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
          where={`${phase.picked.label} on ${location.host}`}
          onCancel={() => {
            dispatch({ type: "cancel" });
          }}
          onSubmit={(fields) => {
            void submit(fields);
          }}
        />
      ) : null}
      {toast ? (
        <Toast
          toast={toast}
          onGone={() => {
            setToast(null);

            if (phase.kind === "done") {
              onClose();
            }
          }}
        />
      ) : null}
    </Inspector>
  );
};
