import type { Page } from "playwright";

const spreadsheet = async (page: Page) => {
  const grid = page.getByRole("grid", { name: "People" });
  const name = grid.getByText("Maya Okafor", { exact: true });
  const review = page.getByRole("toolbar", { name: "Review suggestions" });

  await name.dblclick();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Ada Check");
  await page.keyboard.press("Enter");
  await grid.getByText("Ada Check", { exact: true }).waitFor();
  await page.keyboard.press("ControlOrMeta+z");
  await name.waitFor();

  const role = grid.getByRole("row").nth(1).getByRole("gridcell").nth(3);

  await role.click();
  await page.getByRole("button", { name: "Enrich" }).click();
  await review.getByText("1 suggestion", { exact: true }).waitFor();
  await review.getByRole("button", { name: "Accept" }).click();
  await review.waitFor({ state: "hidden" });

  const suggestion = await role.textContent();

  if (suggestion === null || suggestion.trim() === "") {
    throw new Error("an accepted suggestion left its cell empty");
  }
};

/** How to use each component built on someone's source, by slug. One with no entry only has to render without an error. */
export const BUILT_ON_CHECKS: ReadonlyMap<string, (page: Page) => Promise<void>> = new Map([
  ["spreadsheet", spreadsheet],
]);
