const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The disposable database the suites empty and fill, or undefined when unset or blank. */
export const testDatabaseUrl = () => text(process.env.TEST_TURSO_DATABASE_URL);

/** The database the app's own connection opens in this run, or undefined when unset or blank. */
export const appDatabaseUrl = () => text(process.env.TURSO_DATABASE_URL);
