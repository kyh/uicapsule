import { z } from "zod";

/** A component's lock file: the commit each upstream repository is used at, and where to load it. */
export const UPSTREAM_LOCK = "upstream.lock.json";

/** Where every copy is kept in the assets Blob store, apart from everything else there. */
export const COPIES = "upstream/";

export const upstreamLockSchema = z.record(
  z.string(),
  z.object({
    commit: z.hash("sha1"),
    /** Base URLs that serve the repository at `commit`, in the order to try them. */
    sources: z.array(z.url()).min(1),
  }),
);

export type UpstreamLock = z.infer<typeof upstreamLockSchema>;

export interface RepositoryAtCommit {
  commit: string;
  registry: string;
  repository: string;
  slug: string;
}

/** The registries that are GitHub repositories, the only kind there is a repository to copy. */
export const repositoriesOf = (registries: Readonly<Record<string, string>>) =>
  Object.entries(registries).filter(([, address]) => /^[\w.-]+\/[\w.-]+$/u.test(address));

/** The Blob key prefix of one repository's copy at one commit. */
export const copyOf = ({
  commit,
  registry,
  slug,
}: Pick<RepositoryAtCommit, "commit" | "registry" | "slug">) =>
  `${COPIES}${slug}/${registry}/${commit}/`;

/** The author's files from the public CDN, then our copy of them. */
export const sourcesOf = (at: RepositoryAtCommit, assets: string) => [
  `https://cdn.jsdelivr.net/gh/${at.repository}@${at.commit}/`,
  `${assets}/${copyOf(at)}`,
];

/** Files the copy at the locked commit has, the new commit doesn't, and the component names. */
export const filesStillNamed = (
  before: readonly string[],
  after: ReadonlySet<string>,
  source: string,
) => before.filter((file) => !after.has(file) && source.includes(`"${file}"`));

/** Stored keys no lock in `locks` points at. */
export const unusedCopies = (
  stored: readonly string[],
  locks: readonly { lock: UpstreamLock; slug: string }[],
) => {
  const used = new Set(
    locks.flatMap(({ lock, slug }) =>
      Object.entries(lock).map(([registry, { commit }]) => copyOf({ commit, registry, slug })),
    ),
  );

  return stored.filter((key) => !used.has(`${key.split("/").slice(0, 4).join("/")}/`));
};
