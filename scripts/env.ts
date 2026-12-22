const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The app a script drives: SMOKE_URL, else the local dev server on PORT. */
export const appUrl = () =>
  text(process.env.SMOKE_URL) ?? `http://localhost:${text(process.env.PORT) ?? "3000"}`;

/** A Chromium for `pnpm prove` other than the one Playwright installed, such as a system one. */
export const chromiumPath = () => text(process.env.PROVE_CHROMIUM);

/** The database a script would write to, or undefined when unset or blank. */
export const databaseUrl = () => text(process.env.TURSO_DATABASE_URL);

/** Every variable, for a child process or for `blob-env.ts`, which resolves the Blob store's. */
export const shellEnv = () => ({ ...process.env });
