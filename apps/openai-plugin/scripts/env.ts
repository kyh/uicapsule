const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** Where the package manager was run from, which it sets as INIT_CWD, else this directory. */
export const invokedFrom = () => text(process.env.INIT_CWD) ?? process.cwd();
