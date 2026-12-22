const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The app's database, or undefined when unset or blank. */
export const databaseUrl = () => text(process.env.TURSO_DATABASE_URL);

/** The hosted database's token, or undefined when unset or blank, as for a local file. */
export const databaseAuthToken = () => text(process.env.TURSO_AUTH_TOKEN);
