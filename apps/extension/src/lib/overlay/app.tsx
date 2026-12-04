import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowUp } from "lucide-react";
import { AnnotationLayer, marksBox } from "@repo/inspector/annotation-layer";
import type { AnnotationTool } from "@repo/inspector/annotation-layer";
import { barCommand } from "@repo/inspector/bar-keys";
import type { BarCommand } from "@repo/inspector/bar-keys";
import { CaptureBar } from "@repo/inspector/capture-bar";
import type { BarTool } from "@repo/inspector/capture-bar";
import { labelFor } from "@repo/inspector/element";
import { ElementPicker } from "@repo/inspector/element-picker";
import { Inspector } from "@repo/inspector/inspector-root";
import { unionRect } from "@repo/inspector/geometry";
import { selectionBox, visiblePart } from "@repo/inspector/selection";
import type { Selection } from "@repo/inspector/selection";
import { isTyping, useAnnotations } from "@repo/inspector/use-annotations";

import { decodeFile } from "../encoding.ts";
import type { Encoded, OverlayStart, Session } from "../messages.ts";
import { SaveDialog } from "./save-dialog.tsx";
import type { FieldErrors, Fields, VideoChip } from "./save-dialog.tsx";
import {
  attachVideo,
  captureRect,
  checkSession,
  draftFor,
  emptyFields,
  mediaFor,
  saveDraft,
} from "./save-flow.ts";
import type { Picked } from "./save-flow.ts";
import { Toast } from "./toast.tsx";
import type { ToastData } from "./toast.tsx";

interface Filing {
  busy: string | null;
  errors: FieldErrors;
  initial: Fields;
  picked: Picked;
  problem: string | null;
  references: string[];
  session: Session | null;
  shot: Encoded;
  url: string;
  video: Encoded | null;
  videoChip: VideoChip;
}

type Phase =
  | { kind: "capturing" }
  | { kind: "done" }
  | { kind: "editing" }
  | ({ kind: "dialog" } & Filing);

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

  return { label: selection.kind === "visible" ? "Visible area" : "Area", rect } satisfies Picked;
};

const shotRect = (selection: Selection, marks: Element | null) => {
  const box = selectionBox(selection);
  const drawn = marks ? marksBox(marks) : null;

  return visiblePart(drawn ? unionRect(box, drawn) : box);
};

/**
 * The extension's overlay: the inspect bar over the page, then the save dialog over a capture of
 * the selection with its annotations, then a toast. Closing before saving keeps nothing.
 */
export const OverlayApp = ({ onClose, start }: { onClose: () => void; start: OverlayStart }) => {
  const [selection, setSelection] = useState<Selection | null>(() => initialSelection(start));
  const [tool, setTool] = useState<BarTool>("inspect");
  const [lastAnnotate, setLastAnnotate] = useState<AnnotationTool>("select");
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  const [toast, setToast] = useState<ToastData | null>(null);
  const generation = useRef(0);
  const marks = useRef<HTMLDivElement>(null);
  const editing = phase.kind === "editing";
  const annotations = useAnnotations(editing);

  const updateFiling = (patch: Partial<Filing>) => {
    setPhase((current) => (current.kind === "dialog" ? { ...current, ...patch } : current));
  };

  const chooseTool = (next: BarTool) => {
    setTool(next);

    if (next !== "inspect") {
      setLastAnnotate(next);
    }
  };

  const request = async () => {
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

    generation.current += 1;
    const run = generation.current;
    flushSync(() => {
      setPhase({ kind: "capturing" });
    });
    await nextFrame();
    await nextFrame();

    const result = await captureRect(rect);

    if (!result.ok) {
      setPhase({ kind: "editing" });
      setToast({ text: result.reason, title: "Couldn't capture this", tone: "error" });

      return;
    }

    const picked = pickedFrom(target, rect);

    setPhase({
      busy: null,
      errors: {},
      initial: emptyFields,
      kind: "dialog",
      picked,
      problem: null,
      references: [],
      session: null,
      shot: result.file,
      url: URL.createObjectURL(decodeFile(result.file)),
      video: null,
      videoChip: null,
    });

    void refreshSession(run);

    const video = await attachVideo(picked.element, (videoChip) => {
      if (run === generation.current) {
        updateFiling({
          busy: videoChip?.state === "working" ? "Attaching video…" : null,
          videoChip,
        });
      }
    });

    if (run === generation.current) {
      updateFiling({ busy: null, references: video.references, video: video.video });
    }
  };

  const refreshSession = async (run: number) => {
    const session = await checkSession();

    if (run === generation.current) {
      updateFiling({ session });
    }
  };

  const signedOut = phase.kind === "dialog" && phase.session?.state !== "signed-in";

  const recheckSession = useEffectEvent(() => {
    if (signedOut) {
      void refreshSession(generation.current);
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

  const backToPage = () => {
    generation.current += 1;
    setPhase((current) => {
      if (current.kind === "dialog") {
        URL.revokeObjectURL(current.url);
      }

      return { kind: "editing" };
    });
  };

  const submit = async (fields: Fields) => {
    if (phase.kind !== "dialog" || phase.busy !== null) {
      return;
    }

    const run = generation.current;
    updateFiling({ busy: "Saving…", problem: null });

    const { draft, errors, ok } = await draftFor(
      fields,
      phase.picked,
      phase.references,
      phase.session?.state === "signed-in",
    );

    if (!ok) {
      updateFiling({ busy: null, errors });

      return;
    }

    const saved = await saveDraft(draft, phase.video ? [phase.shot, phase.video] : [phase.shot]);

    if (run !== generation.current) {
      return;
    }

    if (!saved.ok) {
      updateFiling({ busy: null, errors: {}, problem: saved.reason });

      if (saved.signedOut) {
        void refreshSession(run);
      }

      return;
    }

    URL.revokeObjectURL(phase.url);
    setPhase({ kind: "done" });
    setToast(
      saved.savedTo === "account"
        ? {
            text: "Build it from your ideas, or ask your agent: “build my latest UICapsule idea”.",
            title: "Saved to your ideas",
          }
        : {
            text: "If it's picked up, it's built into the gallery.",
            title: "Filed as a request",
          },
    );
  };

  const inspect = () => {
    if (selection?.kind === "visible") {
      setSelection(null);
    }

    chooseTool("inspect");
  };

  const back = () => {
    if (annotations.selectedId !== null) {
      annotations.setSelectedId(null);
    } else if (selection === null) {
      onClose();
    } else {
      setSelection(null);
      chooseTool("inspect");
    }
  };

  const run = (command: BarCommand) => {
    switch (command.kind) {
      case "back": {
        back();
        break;
      }

      case "inspect": {
        inspect();
        break;
      }

      case "submit": {
        void request();
        break;
      }

      case "visible": {
        setSelection({ kind: "visible" });
        chooseTool("inspect");
        break;
      }

      case "tool": {
        chooseTool(command.tool === "last-annotate" ? lastAnnotate : command.tool);
        break;
      }

      default: {
        break;
      }
    }
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const command = editing && !isTyping(event) ? barCommand(event) : null;

    if (command) {
      event.preventDefault();
      event.stopPropagation();
      run(command);
    }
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
    <Inspector capturing={phase.kind === "capturing"}>
      {phase.kind === "done" ? null : (
        <>
          <ElementPicker
            active={editing && tool === "inspect"}
            hint={
              <>
                Click an element or drag an area. <kbd>Esc</kbd> to close.
              </>
            }
            labelFor={labelFor}
            selection={selection}
            onSelect={setSelection}
          />
          <AnnotationLayer
            ref={marks}
            state={annotations}
            tool={editing && tool !== "inspect" ? tool : null}
          />
        </>
      )}
      {editing || phase.kind === "capturing" ? (
        <CaptureBar
          action={{
            icon: <ArrowUp />,
            label: "Save",
            onPress: () => {
              void request();
            },
          }}
          tool={tool}
          visible={selection?.kind === "visible"}
          onGroup={(group) => {
            chooseTool(group === "capture" ? "inspect" : lastAnnotate);
          }}
          onInspect={inspect}
          onTool={chooseTool}
          onVisible={() => {
            setSelection({ kind: "visible" });
          }}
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
          onCancel={backToPage}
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
