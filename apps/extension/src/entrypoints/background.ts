import { ORPCError } from "@orpc/client";
import {
  referenceExtension,
  referenceFieldsSchema,
  referenceSlug,
} from "@repo/contract/reference/reference-schema";
import { saveReference } from "@repo/contract/reference/save-reference";

import { clientFor } from "#/lib/api.ts";
import { cropScreenshot, downloadVideo } from "#/lib/capture.ts";
import { decodeFile, encodeBlob } from "#/lib/encoding.ts";
import { clampToViewport } from "@repo/inspector/geometry";
import { workerRequestSchema } from "#/lib/messages.ts";
import type {
  Encoded,
  FileResult,
  LinkResult,
  OverlayMessage,
  OverlayStart,
  PostsMessage,
  SaveResult,
  Session,
  TagsResult,
  WorkerRequest,
} from "#/lib/messages.ts";
import { isDribbbleShot } from "#/lib/posts/sites.ts";
import { serviceUrlItem } from "#/lib/storage.ts";

const POSTS_SCRIPT = "/content-scripts/posts.js";

const FALLBACK = "Something went wrong. Try again.";

const OFFLINE = "Couldn't reach UICapsule. Check your connection, or the service URL in Settings.";

const reasonFor = (error: Error | null) => {
  if (error instanceof TypeError) {
    return OFFLINE;
  }

  return error?.message ?? FALLBACK;
};

const CAPTURE_GAP_MS = 550;
let lastCapture = 0;

const capture = async (
  request: Extract<WorkerRequest, { type: "capture" }>,
  windowId: number | undefined,
) => {
  const visible = clampToViewport(request.rect, request.viewport);

  if (!visible || windowId === undefined) {
    return { ok: false, reason: "Nothing visible to capture." } satisfies FileResult;
  }

  lastCapture = Date.now();
  const shot = await browser.tabs.captureVisibleTab(windowId, { format: "png" });
  const image = await cropScreenshot(shot, visible, request.viewport.width);

  return { file: await encodeBlob(image, image.name), ok: true } satisfies FileResult;
};

const tile = async (windowId: number | undefined) => {
  if (windowId === undefined) {
    return { ok: false, reason: "Nothing visible to capture." } as const;
  }

  const wait = lastCapture + CAPTURE_GAP_MS - Date.now();

  if (wait > 0) {
    const waited = Promise.withResolvers<null>();

    setTimeout(() => {
      waited.resolve(null);
    }, wait);
    await waited.promise;
  }

  lastCapture = Date.now();

  return {
    dataUrl: await browser.tabs.captureVisibleTab(windowId, { format: "png" }),
    ok: true,
  } as const;
};

const video = async (src: string) => {
  const download = await downloadVideo(src);

  if (!download.ok) {
    return download;
  }

  return {
    file: await encodeBlob(download.file, download.file.name),
    ok: true,
  } satisfies FileResult;
};

const isSignedOut = (error: Error | null) =>
  error instanceof ORPCError && error.code === "UNAUTHORIZED";

const session = async () => {
  const serviceUrl = await serviceUrlItem.getValue();

  try {
    const user = await clientFor(serviceUrl).user.me();

    return {
      email: user.email,
      state: "signed-in",
    } satisfies Session;
  } catch (error) {
    const failure = error instanceof Error ? error : null;

    if (isSignedOut(failure)) {
      return {
        loginUrl: new URL("/auth/login", serviceUrl).href,
        state: "signed-out",
      } satisfies Session;
    }

    return {
      reason: reasonFor(failure),
      state: "unreachable",
    } satisfies Session;
  }
};

const tags = async () => {
  const serviceUrl = await serviceUrlItem.getValue();
  const list = await clientFor(serviceUrl).reference.tags();

  return {
    ok: true,
    tags: list.map(({ count, name, preview }) => ({ count, name, preview })),
  } satisfies TagsResult;
};

const saveLink = async (request: Extract<WorkerRequest, { type: "saveLink" }>) => {
  const serviceUrl = await serviceUrlItem.getValue();

  try {
    const { added, existing, reference } = await clientFor(serviceUrl).reference.saveLink({
      post: request.post,
      tags: request.tag === null ? [] : [request.tag],
      url: request.url,
    });

    let outcome: Extract<LinkResult, { ok: true }>["outcome"] = "saved";

    if (existing) {
      outcome = added.length > 0 ? "added" : "kept";
    }

    return {
      name: reference.name,
      ok: true,
      outcome,
      url: new URL(`/ui/${referenceSlug(reference.id)}`, serviceUrl).href,
    } satisfies LinkResult;
  } catch (error) {
    if (isSignedOut(error instanceof Error ? error : null)) {
      return {
        ok: false,
        reason: "You're signed out. Sign in, then save again.",
        signedOut: true,
      } satisfies LinkResult;
    }

    throw error;
  }
};

const namedFile = (file: Encoded, index: number) => {
  const decoded = decodeFile(file);
  const extension = referenceExtension(decoded.type);

  if (extension === undefined) {
    throw new Error(`Can't save a ${decoded.type || "file"} of that type.`);
  }

  const name = `${index === 0 ? "capture" : `video-${index}`}${extension}`;

  return new File([decoded], name, { type: decoded.type });
};

const save = async (request: Extract<WorkerRequest, { type: "save" }>) => {
  const parsed = referenceFieldsSchema.safeParse(request.draft);

  if (!parsed.success) {
    return {
      ok: false,
      reason: parsed.error.issues[0]?.message ?? "Check the form.",
      signedOut: false,
    } satisfies SaveResult;
  }

  const client = clientFor(await serviceUrlItem.getValue());
  const files = request.files.map((file, index) => namedFile(file, index));

  try {
    const { id, saved } = await saveReference({ ...parsed.data, files }, { client });

    return { id, ok: true, savedTo: saved.savedTo } satisfies SaveResult;
  } catch (error) {
    if (isSignedOut(error instanceof Error ? error : null)) {
      return {
        ok: false,
        reason: "You're signed out. Sign in, then save again.",
        signedOut: true,
      } satisfies SaveResult;
    }

    throw error;
  }
};

const handle = async (request: WorkerRequest, windowId: number | undefined) => {
  switch (request.type) {
    case "capture": {
      return await capture(request, windowId);
    }

    case "video": {
      return await video(request.src);
    }

    case "tile": {
      return await tile(windowId);
    }

    case "save": {
      return await save(request);
    }

    case "session": {
      return await session();
    }

    case "tags": {
      return await tags();
    }

    case "saveLink": {
      return await saveLink(request);
    }

    default: {
      return { ok: false, reason: FALLBACK };
    }
  }
};

const respond = async (
  request: WorkerRequest,
  windowId: number | undefined,
  sendResponse: (response: Awaited<ReturnType<typeof handle>>) => void,
) => {
  try {
    sendResponse(await handle(request, windowId));
  } catch (error) {
    sendResponse({ ok: false, reason: reasonFor(error instanceof Error ? error : null) });
  }
};

const UNREACHABLE = "UICapsule can't capture this page. Open a regular web page and try again.";
const TITLE = "Save a component";

const MENUS = {
  "uicapsule-image": { contexts: ["image"], title: "Save this image", tool: "media" },
  "uicapsule-page": { contexts: ["all"], title: "Capture full page", tool: "page" },
  "uicapsule-region": { contexts: ["all"], title: "Capture region", tool: "region" },
  "uicapsule-video": { contexts: ["video"], title: "Save this video", tool: "media" },
  "uicapsule-visible": { contexts: ["all"], title: "Capture visible area", tool: "visible" },
} satisfies Record<
  string,
  { contexts: ["all" | "image" | "video"]; title: string; tool: OverlayStart["tool"] }
>;

const COMMANDS = {
  "capture-region": "region",
  "capture-visible": "visible",
} satisfies Record<string, OverlayStart["tool"]>;

const isCommand = (command: string): command is keyof typeof COMMANDS =>
  Object.hasOwn(COMMANDS, command);

const createMenus = async () => {
  await browser.contextMenus.removeAll();

  for (const [id, menu] of Object.entries(MENUS)) {
    browser.contextMenus.create({ contexts: menu.contexts, id, title: menu.title });
  }
};

const isMenu = (id: string): id is keyof typeof MENUS => Object.hasOwn(MENUS, id);

const sendToOverlay = async (tabId: number, message: OverlayMessage) => {
  try {
    await browser.scripting.executeScript({ files: ["/overlay.js"], target: { tabId } });
    await browser.tabs.sendMessage(tabId, message);
    await browser.action.setBadgeText({ tabId, text: "" });
    await browser.action.setTitle({ tabId, title: TITLE });
  } catch {
    await browser.action.setBadgeText({ tabId, text: "!" });
    await browser.action.setTitle({ tabId, title: UNREACHABLE });
  }
};

const sendToPosts = async (tabId: number) => {
  try {
    await browser.scripting.executeScript({ files: [POSTS_SCRIPT], target: { tabId } });
    await browser.tabs.sendMessage(tabId, { type: "posts:pick" } satisfies PostsMessage);
  } catch {
    await sendToOverlay(tabId, { type: "overlay:toggle" });
  }
};

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => {
    void createMenus();
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    const id = String(info.menuItemId);

    if (tab?.id !== undefined && isMenu(id)) {
      void sendToOverlay(tab.id, { src: info.srcUrl, tool: MENUS[id].tool, type: "overlay:start" });
    }
  });

  browser.action.onClicked.addListener((tab) => {
    if (tab.id === undefined) {
      return;
    }

    if (tab.url !== undefined && isDribbbleShot(tab.url)) {
      void sendToPosts(tab.id);
    } else {
      void sendToOverlay(tab.id, { type: "overlay:toggle" });
    }
  });

  browser.commands.onCommand.addListener((command, tab) => {
    if (isCommand(command) && tab?.id !== undefined) {
      void sendToOverlay(tab.id, { tool: COMMANDS[command], type: "overlay:start" });
    }
  });

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const request = workerRequestSchema.safeParse(message);

    if (request.success) {
      void respond(request.data, sender.tab?.windowId, sendResponse);
    }

    // oxlint-disable-next-line typescript/strict-void-return -- Chrome keeps the channel open for an async sendResponse only when the listener returns true; @wxt-dev/browser types the listener as returning void
    return request.success;
  });
});
