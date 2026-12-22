import { execFileSync } from "node:child_process";
import type { Page } from "playwright";

import type { SurfaceName } from "./surfaces.ts";

/** What a flow gets: a signed-out page, the extension's capture bar, and this run's id. */
interface FlowContext {
  readonly page: Page;
  readonly baseUrl: string;
  readonly openOverlay: () => Promise<void>;
  readonly stamp: string;
}

/** One feature an agent can reach directly, and the words on screen that prove it worked. */
export interface Flow {
  readonly summary: string;
  readonly surface: SurfaceName;
  readonly route: string;
  readonly files: readonly string[];
  readonly run: (context: FlowContext) => Promise<readonly string[]>;
}

const SEEN_WITHIN_MS = 15_000;

const see = async (page: Page, text: string) => {
  await page
    .getByText(text, { exact: false })
    .filter({ visible: true })
    .first()
    .waitFor({ timeout: SEEN_WITHIN_MS });

  return text;
};

const openHydrated = async (page: Page, url: string) => {
  await page.goto(url, { waitUntil: "load" });
  await page.waitForLoadState("networkidle");
};

const mintSignInCode = (email: string) =>
  execFileSync("pnpm", ["--silent", "sign-in-code", email], { encoding: "utf-8" }).trim();

const wrongCodeFor = (code: string) => (code === "000000" ? "111111" : "000000");

const askForCode = async (page: Page, baseUrl: string, email: string) => {
  await openHydrated(page, `${baseUrl}/auth/login`);
  await page.locator('[data-test="email-input"]').fill(email);
  await page.getByRole("button", { name: "Continue with email" }).click();

  return await see(page, "verification code has been sent");
};

const AUTH_FORM = "apps/web/src/app/(main)/(auth)/_components/auth-form.tsx";
const APP = "apps/web/src/app/(main)/(app)";
const SLUG = "airdrop-radar";

/** Every flow `pnpm prove` can drive, by name. `pnpm prove --list` prints this map. */
export const FLOWS = {
  "account-lifecycle": {
    files: [
      AUTH_FORM,
      `${APP}/_components/claim-username.tsx`,
      `${APP}/settings/settings-view.tsx`,
    ],
    route: "/auth/login",
    run: async ({ baseUrl, page, stamp }) => {
      const email = `prove-${stamp}@uicapsule.local`;
      const username = `prove${stamp}`;
      const codeInput = page.locator('[data-test="code-input"]');
      const sent = await askForCode(page, baseUrl, email);
      const code = mintSignInCode(email);

      await codeInput.pressSequentially(wrongCodeFor(code));
      const refused = await see(page, "That code isn't right");
      await codeInput.fill("");
      await codeInput.pressSequentially(code);
      await page.waitForURL(`${baseUrl}/`);

      await openHydrated(page, `${baseUrl}/settings`);
      await page.getByRole("textbox", { name: "Username" }).fill("x");
      await page.getByRole("button", { name: "Claim" }).click();
      const tooShort = await see(page, "too short");
      await page.getByRole("textbox", { name: "Username" }).fill(username);
      await page.getByRole("button", { name: "Claim" }).click();
      const claimed = await see(page, `@${username}`);

      await page.getByRole("button", { name: "Delete account" }).click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Delete account" }).click();

      return [sent, refused, tooShort, claimed, await see(page, "Your account is deleted.")];
    },
    summary: "Sign in by code (a wrong one refused first), claim a username, delete the account",
    surface: "web",
  },
  "component-page": {
    files: [
      "apps/web/src/app/(main)/(content)/_components/component-workspace.tsx",
      "apps/web/src/app/(main)/(content)/_components/preview-stage.tsx",
      `content/${SLUG}/preview.tsx`,
    ],
    route: `/ui/${SLUG}`,
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, `${baseUrl}/ui/${SLUG}`);
      await page.getByRole("heading", { name: "AirDrop Radar" }).waitFor();
      await page
        .frameLocator(`iframe[src*="/preview-frame/${SLUG}"]`)
        .getByRole("button")
        .first()
        .waitFor({ timeout: SEEN_WITHIN_MS });

      return ["AirDrop Radar"];
    },
    summary: "Open a component: its details beside its live, sandboxed preview",
    surface: "web",
  },
  "extension-bar": {
    files: ["apps/extension/src/entrypoints/overlay.ts", "packages/inspector/src/capture-bar.tsx"],
    route: "/about",
    run: async ({ baseUrl, openOverlay, page }) => {
      await openHydrated(page, `${baseUrl}/about`);
      await openOverlay();

      const annotate = page.getByRole("button", { name: /^Annotate/u });

      await annotate.click({ timeout: SEEN_WITHIN_MS });
      await page.getByRole("button", { name: /^Arrow/u }).waitFor({ timeout: SEEN_WITHIN_MS });
      await page.locator('button[aria-label^="Annotate"][aria-pressed="true"]').waitFor();

      return ["Annotate", "Arrow"];
    },
    summary: "Open the extension's capture bar on a page and switch it to Annotate",
    surface: "extension",
  },
  "sign-out": {
    files: [AUTH_FORM, "apps/web/src/components/profile-button.tsx"],
    route: "/auth/login",
    run: async ({ baseUrl, page }) => {
      const email = "dev@uicapsule.local";

      await askForCode(page, baseUrl, email);
      await page.locator('[data-test="code-input"]').pressSequentially(mintSignInCode(email));
      await page.waitForURL(`${baseUrl}/`);
      await page.getByRole("button", { name: "Account menu" }).click();
      const signedIn = await see(page, email);
      await page.getByRole("menuitem", { name: "Sign out" }).click();
      await page.getByRole("menuitem", { name: "Sign out" }).waitFor({ state: "detached" });
      await page.getByRole("button", { name: "Account menu" }).click();

      return [signedIn, await see(page, "Log in")];
    },
    summary: "Sign in by code, then sign out from the account menu",
    surface: "web",
  },
} satisfies Record<string, Flow>;

export type FlowName = keyof typeof FLOWS;
