import type { Page } from "playwright";

import { mintSignInCode } from "../app-session.ts";
import {
  discoverSignIn,
  redeemCode,
  requestAuthorization,
  searchSignedIn,
} from "../mcp-sign-in.ts";
import type { SurfaceName } from "./surfaces.ts";

interface FlowContext {
  readonly baseUrl: string;
  readonly email: string;
  readonly page: Page;
  readonly stamp: string;
}

/** One feature an agent can reach directly, and the words on screen that show it worked. */
export interface Flow {
  /** `none` is a visitor, `signed-in` starts with a session, `signs-in` makes its own. */
  readonly account: "none" | "signed-in" | "signs-in";
  readonly files: readonly string[];
  readonly route: string;
  readonly run: (context: FlowContext) => Promise<readonly string[]>;
  readonly summary: string;
  readonly surface: SurfaceName;
}

const SEEN_WITHIN_MS = 30_000;
const PANEL_TOGGLES = 4;
const SHEET_DRAG_PX = 60;

const SHEET_AT_REST = `(() => {
  const sheet = document.querySelector("[data-slot=drawer-content]");

  return sheet !== null
    && !sheet.hasAttribute("data-starting-style")
    && sheet.getAnimations().length === 0;
})()`;

const DIALOG_AT_REST = `(() => {
  const dialog = document.querySelector("[data-slot=dialog-content]");

  return dialog !== null && dialog.getAnimations().length === 0;
})()`;

const WATCH_DIALOG_CLOSE = `(() => {
  const popup = document.querySelector("[data-slot=dialog-content]");
  const backdrop = document.querySelector("[data-slot=dialog-overlay]");

  const afterFade = (part) => {
    for (const animation of part.getAnimations()) {
      animation.finish();
    }

    return getComputedStyle(part).opacity;
  };

  new MutationObserver((_, observer) => {
    if (!popup.hasAttribute("data-closed")) {
      return;
    }

    observer.disconnect();
    window.dialogClose = {
      flaws: [
        popup.querySelector("input[type=search]") === null && "the dialog emptied before it was gone",
        afterFade(backdrop) !== "0" && "the backdrop came back after its fade",
        afterFade(popup) !== "0" && "the dialog came back after its fade",
      ].filter(Boolean).join(", "),
    };
  }).observe(popup, { attributes: true });
})()`;

const PATIENT_CLICK_MS = 600;

const WATCH_FILTER_CLOSE = `(() => {
  const menu = document.querySelector("[data-slot=navigation-menu-popup]");
  const shown = () => [menu.innerText, menu.querySelectorAll("input").length].join();
  const before = shown();

  new MutationObserver((_, observer) => {
    if (menu.hasAttribute("data-closed") || menu.hasAttribute("data-ending-style")) {
      observer.disconnect();
      window.filterClose = { kept: shown() === before };
    }
  }).observe(menu, { attributes: true });
})()`;

const PANEL_SLID = `(async () => {
  const transitions = document.getAnimations().filter((one) => one instanceof CSSTransition);

  await Promise.allSettled(transitions.map(({ finished }) => finished));
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
})()`;

const COUNT_PREVIEW_RESIZES = `(() => {
  const frame = document.querySelector("iframe");
  let resizes = -1;

  new ResizeObserver(() => {
    resizes += 1;
    frame.dataset.resizes = String(resizes);
  }).observe(frame);
})()`;

const see = async (scope: Pick<Page, "getByText">, text: string) => {
  const words = scope.getByText(text, { exact: false }).filter({ visible: true }).first();

  await words.waitFor({ timeout: SEEN_WITHIN_MS });
  await words.scrollIntoViewIfNeeded();

  return text;
};

const CONTROLS_HYDRATED = `(() => {
  const controls = [...document.querySelectorAll("button, input")];

  return controls.length > 0 && controls.every((control) =>
    Object.keys(control).some((key) => key.startsWith("__reactProps$")));
})()`;

const openHydrated = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForFunction(CONTROLS_HYDRATED, undefined, { timeout: SEEN_WITHIN_MS });
};

const wrongCodeFor = (code: string) => (code === "000000" ? "111111" : "000000");

const APP = "apps/web/src/app/(main)/(app)";
const AUTH = "apps/web/src/app/(main)/(auth)";
const WORKSPACE = "apps/web/src/app/(main)/(references)/_components";
const OVERLAY = "apps/extension/src/lib/overlay";

const CLICK_TOOLBAR_ICON = `(async () => {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  await chrome.scripting.executeScript({ files: ["/overlay.js"], target: { tabId: tab.id } });
  await chrome.tabs.sendMessage(tab.id, { type: "overlay:toggle" });
})()`;

/** Every flow `pnpm e2e` can drive, by name. `pnpm e2e --list` prints this map. */
export const FLOWS = {
  "ai-search": {
    account: "none",
    files: ["apps/web/src/components/search-button.tsx", "apps/web/src/lib/search/"],
    route: "/?q=<words>&mode=ai",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, baseUrl);
      await page.keyboard.press("ControlOrMeta+k");

      const words = page.getByRole("searchbox", { name: "Search components" });
      const action = page.getByRole("button", { name: "AI Search" });
      await words.waitFor();

      if (await action.isVisible()) {
        throw new Error("AI Search shows before anything is typed");
      }

      await words.fill("dynamic island");
      await action.click();
      await page.waitForURL("**/?q=dynamic+island&mode=ai#gallery", { timeout: SEEN_WITHIN_MS });

      const chip = await see(page, "“dynamic island”");

      await page.getByRole("button", { exact: true, name: "Search ⌘K" }).click();
      await words.fill("dial");
      await page.getByRole("button", { name: "Apply" }).click();
      await page.waitForURL("**/?q=dial#gallery", { timeout: SEEN_WITHIN_MS });

      return [chip, "AI Search ran in AI mode", "Apply ran a standard search"];
    },
    summary: "Type in the search dialog and run it as an AI search",
    surface: "web",
  },
  "component-props": {
    account: "none",
    files: [
      `${WORKSPACE}/component-workspace.tsx`,
      `${WORKSPACE}/prop-controls.tsx`,
      `${WORKSPACE}/code-dock.tsx`,
      "apps/web/src/lib/preview-protocol.ts",
    ],
    route: "/ui/loaders",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, `${baseUrl}/ui/loaders`);
      const preview = page.frameLocator("iframe");
      const before = await see(preview, "Refactor the auth hook");

      await page.getByRole("combobox", { name: "View" }).click();
      await page.getByRole("option", { name: "All loaders" }).click();
      await preview.getByRole("region", { name: "Globe" }).waitFor({ timeout: SEEN_WITHIN_MS });

      await page.getByRole("button", { name: "Show code" }).click();
      const code = await see(page, "preview.tsx");

      return [before, "the preview drew every loader family", code];
    },
    summary: "Change a component's prop, see its live preview follow, and open its code",
    surface: "web",
  },
  "component-jump": {
    account: "none",
    files: [`${WORKSPACE}/workspace-shell.tsx`, "references/finkelman-ui/finkelman-ui.tsx"],
    route: "/ui/finkelman-ui",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, `${baseUrl}/ui/finkelman-ui`);
      const preview = page.frameLocator("iframe");
      const first = await see(preview, "Loud UI");

      await page.getByRole("combobox", { name: "Set" }).click();
      await page.getByRole("option", { name: "Kaiju UI" }).click();
      await preview.locator("kaiju-password").waitFor({ timeout: SEEN_WITHIN_MS });

      const shifted = await page.evaluate<number>(
        `document.querySelector("#component-workspace").scrollTop + window.scrollY`,
      );

      if (shifted !== 0) {
        throw new Error(`The preview's jump scrolled the page around it by ${shifted}px`);
      }

      return [first, "the preview jumped to Kaiju UI", "the page around it stayed put"];
    },
    summary: "Jump a preview to another section without moving the page around it",
    surface: "web",
  },
  "connect-agent": {
    account: "signed-in",
    files: [
      `${AUTH}/_components/consent-form.tsx`,
      "packages/service/src/auth/auth.ts",
      "apps/web/src/app/mcp/",
      `${APP}/settings/settings-view.tsx`,
    ],
    route: "/auth/consent",
    run: async ({ baseUrl, page, stamp }) => {
      const name = `Agent ${stamp}`;
      const server = await discoverSignIn(baseUrl);
      const request = await requestAuthorization(server, name);

      await page.route(`${request.redirectUri}**`, async (route) => {
        await route.fulfill({ body: "<p>The agent has its code.</p>", contentType: "text/html" });
      });
      await openHydrated(page, request.url);
      const asked = await see(page, `Allow ${name} to use your account?`);
      await page.getByRole("button", { exact: true, name: "Allow" }).click();
      await see(page, "The agent has its code.");

      const token = await redeemCode(server, request, page.url());

      if (!(await searchSignedIn(baseUrl, { limit: 1, mineOnly: true }, token))) {
        throw new Error("/mcp does not see the account behind the token consent gave");
      }

      await openHydrated(page, `${baseUrl}/settings`);

      return [asked, "/mcp answered as the account", await see(page, name)];
    },
    summary: "Allow an agent on the consent screen, call /mcp as it, and find it in Settings",
    surface: "web",
  },
  "copy-button": {
    account: "none",
    files: [
      "packages/ui/src/components/copy-button.tsx",
      `${APP}/install/_components/install-guide.tsx`,
    ],
    route: "/install/mcp",
    run: async ({ baseUrl, page }) => {
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await openHydrated(page, `${baseUrl}/install/mcp`);

      const idle = page.getByRole("button", { exact: true, name: "Copy the server URL" });
      const copied = page.getByRole("button", { exact: true, name: "Copied" });

      await idle.click();
      await copied.waitFor({ timeout: SEEN_WITHIN_MS });
      const text = await page.evaluate<string>("navigator.clipboard.readText()");

      if (!text.endsWith("/mcp")) {
        throw new Error(`The clipboard holds "${text}", not the server URL`);
      }

      await idle.waitFor({ timeout: SEEN_WITHIN_MS });

      return [`copied ${text}`, "the button went back to its copy icon"];
    },
    summary: "Copy the server URL, see the button confirm it, then reset",
    surface: "web",
  },
  "install-buttons": {
    account: "none",
    files: [
      `${APP}/install/_components/hero-action.tsx`,
      `${APP}/install/_components/install-guide.tsx`,
    ],
    route: "/install/mcp",
    run: async ({ baseUrl, page }) => {
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await openHydrated(page, `${baseUrl}/install/mcp`);

      const header = page.getByRole("main").locator("header");
      const chatgpt = header.getByRole("link", { exact: true, name: "Add to ChatGPT" });
      const claude = header.getByRole("link", { exact: true, name: "Add to Claude" });

      await chatgpt.waitFor({ timeout: SEEN_WITHIN_MS });
      await claude.waitFor({ timeout: SEEN_WITHIN_MS });
      await header.getByRole("button", { exact: true, name: "Copy prompt" }).click();
      await page
        .getByText("Copied. Paste it into your agent.")
        .first()
        .waitFor({ timeout: SEEN_WITHIN_MS });
      const text = await page.evaluate<string>("navigator.clipboard.readText()");

      if (!text.startsWith("Add the UICapsule MCP server")) {
        throw new Error(`The clipboard holds "${text}", not the setup prompt`);
      }

      return ["ChatGPT and Claude link to their listings", "Copy prompt copied the setup prompt"];
    },
    summary: "See ChatGPT, Claude and Copy prompt in the header, and copy the setup prompt",
    surface: "web",
  },
  "delete-account": {
    account: "signed-in",
    files: [`${APP}/settings/settings-view.tsx`, "packages/service/src/account/account-files.ts"],
    route: "/settings",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, `${baseUrl}/settings`);
      await page.getByRole("button", { name: "Delete account" }).click();
      const asked = await see(page, "Delete your account?");
      await page.getByRole("alertdialog").getByRole("button", { name: "Delete account" }).click();

      const said = await see(page, "Your account is deleted.");
      await page.waitForURL(`${baseUrl}/`, { timeout: SEEN_WITHIN_MS });

      return [asked, said];
    },
    summary: "Delete your account from Settings",
    surface: "web",
  },
  "extension-bar": {
    account: "none",
    files: ["apps/extension/src/entrypoints/overlay.ts", "packages/inspector/src/capture-bar.tsx"],
    route: "/about",
    run: async ({ baseUrl, page }) => {
      const context = page.context();
      const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));

      await openHydrated(page, `${baseUrl}/about`);
      await page.bringToFront();
      await worker.evaluate(CLICK_TOOLBAR_ICON);
      await page.getByRole("button", { name: /^Annotate/u }).click({ timeout: SEEN_WITHIN_MS });
      await page.getByRole("button", { name: /^Arrow/u }).waitFor({ timeout: SEEN_WITHIN_MS });
      await page.locator('button[aria-label^="Annotate"][aria-pressed="true"]').waitFor();

      return ["Annotate", "Arrow"];
    },
    summary: "Open the extension's capture bar on a page and switch it to Annotate",
    surface: "extension",
  },
  "extension-capture": {
    account: "signed-in",
    files: [
      "apps/extension/src/entrypoints/options/app.tsx",
      `${OVERLAY}/app.tsx`,
      `${OVERLAY}/save-dialog.tsx`,
      "packages/inspector/src/capture-bar.tsx",
    ],
    route: "/about",
    run: async ({ baseUrl, page }) => {
      const context = page.context();
      const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));

      const options = await context.newPage();

      await options.goto(`chrome-extension://${new URL(worker.url()).host}/options.html`);
      await options.getByRole("textbox", { name: "Saves to" }).fill(baseUrl);
      await options.getByRole("button", { exact: true, name: "Save" }).click();
      await options.getByRole("button", { exact: true, name: "Saved" }).waitFor();
      await options.close();

      await openHydrated(page, `${baseUrl}/about`);
      await page.bringToFront();
      await worker.evaluate(CLICK_TOOLBAR_ICON);
      const heading = page.getByRole("heading", { level: 1 });
      await page.getByRole("button", { name: "Inspect" }).waitFor({ timeout: SEEN_WITHIN_MS });
      const box = await heading.boundingBox();

      if (box === null) {
        throw new Error("the page's heading is not on screen");
      }

      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.up();
      await page.getByRole("button", { name: "Save (" }).click();

      const dialog = page.getByRole("dialog");
      const account = await see(dialog, "Saves to your references");
      const where = await see(dialog, `on ${new URL(baseUrl).host}`);

      if (!(await dialog.getByText(/^h1\b/u).isVisible())) {
        throw new Error("the save dialog does not say it captured the page's heading");
      }

      return [`an h1 captured ${where}`, account];
    },
    summary: "Point the extension at the site, pick a heading and reach the save dialog, signed in",
    surface: "extension",
  },
  "filter-close": {
    account: "none",
    files: [`${APP}/_components/filter-bar.tsx`, "packages/ui/src/components/navigation-menu.tsx"],
    route: "/",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, baseUrl);
      await page.getByRole("button", { name: "Components" }).click();

      const menu = page.locator("[data-slot=navigation-menu-popup]");

      await menu.getByRole("textbox").fill("navigation");
      await menu.getByText("Controls").waitFor({ state: "detached" });
      await page.evaluate(WATCH_FILTER_CLOSE);
      await page.keyboard.press("Escape");
      await page.waitForFunction("window.filterClose", undefined, { timeout: SEEN_WITHIN_MS });

      if (!(await page.evaluate<boolean>("window.filterClose.kept"))) {
        throw new Error("the filter menu dropped its search while closing");
      }

      await menu.waitFor({ state: "detached" });

      return ["the filter menu kept its search until it was gone"];
    },
    summary: "Search a filter menu, close it and see it leave as it was",
    surface: "web",
  },
  "filter-pin": {
    account: "none",
    files: [`${APP}/_components/filter-bar.tsx`, "packages/ui/src/components/navigation-menu.tsx"],
    route: "/",
    run: async ({ baseUrl, page }) => {
      await page.clock.install();
      await openHydrated(page, baseUrl);

      const styles = page.getByRole("button", { name: "Styles" });
      const opened = page.locator("[data-slot=navigation-menu-trigger][data-popup-open]");

      await page.getByRole("button", { name: "Components" }).click();
      await styles.hover();
      await opened.filter({ hasText: "Styles" }).waitFor({ timeout: SEEN_WITHIN_MS });
      await page.clock.fastForward(PATIENT_CLICK_MS);
      await styles.click();

      if ((await opened.count()) !== 1) {
        throw new Error("clicking the hovered filter menu closed it");
      }

      await styles.click();
      await opened.waitFor({ state: "detached", timeout: SEEN_WITHIN_MS });

      return ["a click kept the hovered filter menu open, and a second click closed it"];
    },
    summary: "Hover to a second filter menu, click it and see it stay open until clicked again",
    surface: "web",
  },
  "gallery-search": {
    account: "none",
    files: [
      "apps/web/src/components/search-button.tsx",
      "apps/web/src/lib/search/",
      `${APP}/_components/gallery.tsx`,
    ],
    route: "/?q=<words>",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, baseUrl);
      await page.keyboard.press("ControlOrMeta+k");
      await page.getByRole("searchbox", { name: "Search components" }).fill("dynamic island");
      await page.keyboard.press("Enter");
      const chip = await see(page, "“dynamic island”");
      const found = await see(page.locator("#gallery"), "Dynamic Island");
      await page.locator("#gallery").getByRole("link", { name: "Dynamic Island" }).click();
      await page.waitForURL("**/ui/dynamic-island", { timeout: SEEN_WITHIN_MS });

      const install = await see(page, "@uicapsule/dynamic-island");
      await page.getByRole("combobox", { name: "Activity" }).waitFor({ timeout: SEEN_WITHIN_MS });

      return [chip, found, install, "the preview sent its props"];
    },
    summary: "Search the gallery from the ⌘K panel and open what it finds",
    surface: "web",
  },
  "hero-search": {
    account: "none",
    files: [
      `${APP}/_components/hero-search.tsx`,
      `${APP}/_components/hero.tsx`,
      "apps/web/src/components/apply-search.ts",
    ],
    route: "/?q=<words>&mode=ai#gallery",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, baseUrl);

      const words = page.getByRole("textbox", { name: "Describe a component" });
      const find = page.getByRole("button", { name: "Find with AI" });

      const headerSearch = page.getByRole("button", { exact: true, name: "Search ⌘K" });

      if (await headerSearch.isVisible()) {
        throw new Error("the header search shows beside the prompt box");
      }

      await find.click();

      if (!(await words.evaluate((box) => box === document.activeElement))) {
        throw new Error("the arrow did not lead to the empty prompt box");
      }

      await words.fill("dynamic island");
      await words.press("Enter");
      await page.waitForURL("**/?q=dynamic+island&mode=ai#gallery", { timeout: SEEN_WITHIN_MS });

      const chip = await see(page, "“dynamic island”");
      const found = await see(page.locator("#gallery"), "Dynamic Island");

      await headerSearch.waitFor({ timeout: SEEN_WITHIN_MS });

      if ((await words.inputValue()) !== "dynamic island") {
        throw new Error("the prompt box lost the words it searched for");
      }

      return [
        chip,
        found,
        "the prompt box kept its words",
        "the header search came back past the hero",
      ];
    },
    summary: "Describe a component in the home page's prompt box and find it in the gallery",
    surface: "web",
  },
  "save-link": {
    account: "signed-in",
    files: [
      `${APP}/share/share-view.tsx`,
      "packages/service/src/reference/reference-service.ts",
      `${WORKSPACE}/reference-workspace.tsx`,
    ],
    route: "/share?url=<link>",
    run: async ({ baseUrl, page, stamp }) => {
      const shared = new URLSearchParams({
        title: `Saved ${stamp}`,
        url: `https://example.com/?saved=${stamp}`,
      });

      await openHydrated(page, `${baseUrl}/share?${shared.toString()}`);
      await page.waitForURL(/\/ui\/[^/]+$/u, { timeout: SEEN_WITHIN_MS });

      return [await see(page, `Saved ${stamp}`), await see(page, "Saved as a link")];
    },
    summary: "Share a link to the site and land on the reference it became",
    surface: "web",
  },
  "search-close": {
    account: "none",
    files: ["packages/ui/src/components/dialog.tsx", "apps/web/src/components/search-button.tsx"],
    route: "/",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, baseUrl);
      await page.keyboard.press("ControlOrMeta+k");
      await page.getByRole("searchbox", { name: "Search components" }).waitFor();
      await page.waitForFunction(DIALOG_AT_REST, undefined, { timeout: SEEN_WITHIN_MS });
      await page.evaluate(WATCH_DIALOG_CLOSE);
      await page.keyboard.press("Escape");
      await page.waitForFunction("window.dialogClose", undefined, { timeout: SEEN_WITHIN_MS });

      const flaws = await page.evaluate<string>("window.dialogClose.flaws");

      await page.locator("[data-slot=dialog-content]").waitFor({ state: "detached" });

      if (flaws !== "") {
        throw new Error(flaws);
      }

      return ["the search dialog faded out whole, without a flash"];
    },
    summary: "Close the search dialog and see it fade out without a flash",
    surface: "web",
  },
  "sheet-drag": {
    account: "none",
    files: ["packages/ui/src/components/drawer.tsx", "apps/web/src/components/search-button.tsx"],
    route: "/",
    run: async ({ baseUrl, page }) => {
      await page.setViewportSize({ height: 844, width: 390 });
      await openHydrated(page, baseUrl);
      await page.keyboard.press("ControlOrMeta+k");

      const sheet = page.locator("[data-slot=drawer-content]");

      const top = async () => {
        const box = await sheet.boundingBox();

        if (box === null) {
          throw new Error("the search sheet is not on screen");
        }

        return box.y;
      };

      await sheet.waitFor({ timeout: SEEN_WITHIN_MS });
      await page.waitForFunction(SHEET_AT_REST, undefined, { timeout: SEEN_WITHIN_MS });

      const x = 195;
      const y = (await top()) + 8;

      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + 1);

      const from = await top();

      await page.mouse.move(x, y + 1 + SHEET_DRAG_PX, { steps: 6 });

      const moved = Math.round((await top()) - from);

      await page.mouse.up();

      if (moved !== SHEET_DRAG_PX) {
        throw new Error(`a ${SHEET_DRAG_PX}px drag moved the sheet ${moved}px`);
      }

      return [`a ${SHEET_DRAG_PX}px drag moved the sheet ${moved}px`];
    },
    summary: "Drag a phone's bottom sheet and see it keep to the finger",
    surface: "web",
  },
  "private-skills": {
    account: "signed-in",
    files: [
      `${APP}/settings/member-skills.tsx`,
      "packages/service/src/skill/",
      "apps/web/src/lib/agent/mcp-member-skills.ts",
    ],
    route: "/settings",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, `${baseUrl}/settings`);
      const offered = await see(page, "Private skills");
      const field = page.getByLabel("Interface Craft token");

      await field.fill("npx @interfacecraft/install@latest --token=not-a-real-token");
      await page.getByRole("button", { name: "Connect Interface Craft" }).click();

      return [offered, await see(page, "Interface Craft didn't accept that token")];
    },
    summary: "Paste a skill library's install command in Settings, and see a wrong token refused",
    surface: "web",
  },
  "sign-in": {
    account: "signs-in",
    files: [`${AUTH}/_components/auth-form.tsx`, "apps/web/src/lib/next-path.ts"],
    route: "/settings",
    run: async ({ email, page }) => {
      await page.waitForURL(/\/auth\/login/u, { timeout: SEEN_WITHIN_MS });
      await page.waitForFunction(CONTROLS_HYDRATED, undefined, { timeout: SEEN_WITHIN_MS });
      await page.locator("[data-test='email-input']").fill(email);
      await page.getByRole("button", { name: "Continue with email" }).click();
      const sent = await see(page, "Didn't receive a code?");
      const codeInput = page.locator("[data-test='code-input']");
      const code = mintSignInCode(email);

      await codeInput.pressSequentially(wrongCodeFor(code));
      const refused = await see(page, "That code isn't right");
      await codeInput.fill("");
      await codeInput.pressSequentially(code);
      await page.waitForURL(/\/settings$/u, { timeout: SEEN_WITHIN_MS });

      const landed = await see(page, "Pick a username before building");

      await page.getByRole("button", { name: "Account menu" }).click();
      await page.getByRole("menuitem", { name: "Sign out" }).click();
      await page.waitForURL(/\/auth\/login/u, { timeout: SEEN_WITHIN_MS });
      await page.locator("[data-test='email-input']").waitFor({ timeout: SEEN_WITHIN_MS });

      return [sent, refused, landed, "signed out to an empty sign-in form"];
    },
    summary:
      "Open Settings signed out, sign in by an emailed code (a wrong one refused), land back, sign out",
    surface: "web",
  },
  "sign-out": {
    account: "signed-in",
    files: ["apps/web/src/components/profile-button.tsx"],
    route: "/",
    run: async ({ baseUrl, email, page }) => {
      const menu = page.getByRole("button", { name: "Account menu" });
      const signOut = page.getByRole("menuitem", { name: "Sign out" });

      await openHydrated(page, baseUrl);
      await menu.click();
      const signedIn = await see(page, email);
      await Promise.all([page.waitForEvent("load"), signOut.click()]);
      await page.waitForFunction(CONTROLS_HYDRATED, undefined, { timeout: SEEN_WITHIN_MS });
      await menu.click();

      return [signedIn, await see(page, "Login")];
    },
    summary: "Sign out from the account menu",
    surface: "web",
  },
  "username-claim": {
    account: "signed-in",
    files: [`${APP}/_components/claim-username.tsx`, `${APP}/u/[user]/page.tsx`],
    route: "/settings",
    run: async ({ baseUrl, page, stamp }) => {
      const username = `e2e-${stamp}`;

      await openHydrated(page, `${baseUrl}/settings`);
      await page.getByRole("textbox", { name: "Username" }).fill("x");
      await page.getByRole("button", { name: "Claim" }).click();
      const refused = await see(page, "too short");
      await page.getByRole("textbox", { name: "Username" }).fill(username);
      await page.getByRole("button", { name: "Claim" }).click();
      await page.getByRole("link", { name: `@${username}` }).click();
      await page.waitForURL(`**/u/${username}`, { timeout: SEEN_WITHIN_MS });

      return [refused, await see(page.getByRole("main"), username)];
    },
    summary: "Claim a username in Settings (a short one refused) and open the profile it makes",
    surface: "web",
  },
  "workspace-panels": {
    account: "none",
    files: [
      `${WORKSPACE}/docked-panel.tsx`,
      `${WORKSPACE}/panel-layout-state.ts`,
      `${WORKSPACE}/use-splitter.ts`,
      `${WORKSPACE}/workspace-shell.tsx`,
    ],
    route: "/ui/loaders",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, `${baseUrl}/ui/loaders`);
      await see(page.frameLocator("iframe"), "Refactor the auth hook");

      const splitter = page.getByRole("separator", { name: "Resize the details panel" });
      const from = await splitter.boundingBox();

      if (!from) {
        throw new Error("The details panel has no resize handle");
      }

      await page.mouse.move(from.x + 4, from.y + 200);
      await page.mouse.down();
      await page.mouse.move(from.x + 104, from.y + 200, { steps: 10 });
      await page.mouse.up();

      const size = await splitter.getAttribute("aria-valuenow");

      if (size !== "440") {
        throw new Error(`A 100px drag left the 340px details panel at ${size}px`);
      }

      await page.evaluate(COUNT_PREVIEW_RESIZES);

      const toggle = async (name: string) => {
        await page.getByRole("button", { exact: true, name }).click({ timeout: SEEN_WITHIN_MS });
        await page.evaluate(PANEL_SLID);
      };

      await toggle("Hide details");
      await toggle("Hide props");
      await toggle("Show props");
      await toggle("Show code");

      const count = Number(await page.locator("iframe").getAttribute("data-resizes"));

      if (count !== PANEL_TOGGLES) {
        throw new Error(`${PANEL_TOGGLES} panel toggles resized the preview ${count} times`);
      }

      return [
        "a 100px drag widened the details panel by 100px",
        `${PANEL_TOGGLES} panel toggles resized the preview ${count} times`,
        await see(page, "preview.tsx"),
      ];
    },
    summary: "Drag, close and open the workspace's panels, with the preview resizing once each",
    surface: "web",
  },
} satisfies Record<string, Flow>;

export type FlowName = keyof typeof FLOWS;
