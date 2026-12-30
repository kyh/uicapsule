import { createRoot } from "react-dom/client";
import { Copy } from "lucide-react";
import { AnnotationLayer } from "@repo/inspector/annotation-layer";
import type { Annotation } from "@repo/inspector/annotations";
import { strokeBounds } from "@repo/inspector/annotations";
import { CaptureBar } from "@repo/inspector/capture-bar";
import { labelFor, selectorFor } from "@repo/inspector/element";
import { ElementPicker } from "@repo/inspector/element-picker";
import type { Point, Rect } from "@repo/inspector/geometry";
import { Inspector } from "@repo/inspector/inspector-root";
import { Key } from "@repo/inspector/key";
import { selectionBox } from "@repo/inspector/selection";
import type { Selection } from "@repo/inspector/selection";
import { inspectorCss } from "@repo/inspector/styles";
import { isTyping, useAnnotations } from "@repo/inspector/use-annotations";
import { useCaptureBar } from "@repo/inspector/use-capture-bar";

import { mcpInspectPrompt } from "./inspect-prompt.ts";
import type { InspectPick } from "./inspect-prompt.ts";

interface InspectorOptions {
  name: string;
  onClose: () => void;
  onCopied: (ok: boolean) => void;
  siteUrl: string;
  slug: string;
}

const HOST_TAG = "uicapsule-inspector";

const MAX_MARKS = 50;

const MAX_NOTE = 500;

const PAGE_EVENTS = [
  "click",
  "dblclick",
  "keydown",
  "keypress",
  "keyup",
  "mousedown",
  "mouseup",
  "pointercancel",
  "pointerdown",
  "pointermove",
  "pointerup",
];

const typingInInspector = (event: KeyboardEvent) => {
  const [target] = event.composedPath();
  const root = target instanceof Node ? target.getRootNode() : null;

  return isTyping(event) && root instanceof ShadowRoot && root.host.localName === HOST_TAG;
};

const isShell = (element: Element) =>
  element === document.documentElement || element === document.body || element.id === "root";

const textOf = (element: Element) =>
  (element.textContent ?? "").replaceAll(/\s+/gu, " ").trim().slice(0, 80);

const elementAt = (point: Point) =>
  document
    .elementsFromPoint(point.x - window.scrollX, point.y - window.scrollY)
    .find((element) => element.localName !== HOST_TAG && !isShell(element));

const contains = (outer: DOMRect, inner: Rect) =>
  outer.left <= inner.x &&
  outer.top <= inner.y &&
  outer.right >= inner.x + inner.width &&
  outer.bottom >= inner.y + inner.height;

const elementAround = (rect: Rect) => {
  let current = elementAt({
    x: rect.x + rect.width / 2 + window.scrollX,
    y: rect.y + rect.height / 2 + window.scrollY,
  });

  while (current && !isShell(current) && !contains(current.getBoundingClientRect(), rect)) {
    current = current.parentElement ?? undefined;
  }

  return current && !isShell(current) ? current : undefined;
};

const markPoint = (annotation: Annotation) => {
  if (annotation.kind === "arrow") {
    return annotation.to;
  }

  if (annotation.kind === "text") {
    return { x: annotation.at.x + 4, y: annotation.at.y + 4 };
  }

  const bounds = strokeBounds(annotation.points);

  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
};

const describeSelection = (selection: Selection) => {
  const box = selectionBox(selection);

  if (selection.kind === "element") {
    return {
      height: Math.round(box.height),
      kind: "element",
      label: labelFor(selection.element),
      selector: selectorFor(selection.element),
      text: textOf(selection.element),
      width: Math.round(box.width),
    } satisfies InspectPick["selection"];
  }

  if (selection.kind === "area") {
    const around = elementAround(box);

    return {
      height: Math.round(box.height),
      kind: "area",
      target: around ? labelFor(around) : null,
      width: Math.round(box.width),
    } satisfies InspectPick["selection"];
  }

  return { kind: "visible" } satisfies InspectPick["selection"];
};

const describeMarks = (annotations: Annotation[]) =>
  annotations.slice(0, MAX_MARKS).map((annotation) => {
    const target = elementAt(markPoint(annotation));

    return {
      kind: annotation.kind,
      target: target ? labelFor(target) : null,
      text: annotation.kind === "text" ? annotation.text.slice(0, MAX_NOTE) : "",
    } satisfies InspectPick["marks"][number];
  });

const PreviewInspector = ({ name, onClose, onCopied, siteUrl, slug }: InspectorOptions) => {
  const annotations = useAnnotations(true);

  const copyPrompt = async (selection: Selection | null) => {
    const pick = {
      marks: describeMarks(annotations.annotations),
      selection: describeSelection(selection ?? { kind: "visible" }),
    } satisfies InspectPick;

    try {
      await navigator.clipboard.writeText(mcpInspectPrompt({ name, pick, siteUrl, slug }));
      onCopied(true);
    } catch {
      onCopied(false);
    }
  };

  const capture = useCaptureBar({
    annotations,
    ignoreKey: typingInInspector,
    keys: true,
    onClose,
    onSubmit: (selection) => {
      void copyPrompt(selection);
    },
  });

  return (
    <Inspector>
      <ElementPicker
        active={capture.tool === "inspect"}
        hint={
          <>
            Click an element or drag an area. <Key>Esc</Key> to close.
          </>
        }
        labelFor={labelFor}
        {...capture.picker}
      />
      <AnnotationLayer
        state={annotations}
        tool={capture.tool === "inspect" ? null : capture.tool}
      />
      <CaptureBar
        action={{
          icon: <Copy />,
          label: "Copy prompt",
          onPress: () => {
            void copyPrompt(capture.selection);
          },
        }}
        {...capture.bar}
      />
    </Inspector>
  );
};

/**
 * Mounts the inspector in a shadow root on the preview document, so the component's styles and
 * the inspector's never meet, and stops its events at the host so the component never reacts to
 * them. Returns the unmount.
 */
export const mountInspector = (options: InspectorOptions) => {
  const host = document.createElement(HOST_TAG);
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  const container = document.createElement("div");
  const root = createRoot(container);
  const controller = new AbortController();

  for (const type of PAGE_EVENTS) {
    host.addEventListener(
      type,
      (event) => {
        event.stopPropagation();
      },
      { signal: controller.signal },
    );
  }

  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }

  style.textContent = inspectorCss;
  shadow.append(style, container);
  document.documentElement.append(host);
  root.render(<PreviewInspector {...options} />);

  return () => {
    controller.abort();
    root.unmount();
    host.remove();
  };
};
