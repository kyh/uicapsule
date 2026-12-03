/** A blob as a listing returns it. */
export interface ListedBlob {
  pathname: string;
  uploadedAt: Date;
}

/**
 * The blobs to delete: those whose group (the first `depth` path segments, such as
 * `components/<user>/<slug>/<build>`) is not in `keep` and was last written before `cutoff`, so an
 * upload still in progress is never cut short.
 */
export const orphanedBlobs = (
  blobs: ListedBlob[],
  { cutoff, depth, keep }: { cutoff: Date; depth: number; keep: ReadonlySet<string> },
) => {
  const groups = new Map<string, ListedBlob[]>();

  for (const blob of blobs) {
    const group = blob.pathname.split("/").slice(0, depth).join("/");
    groups.set(group, [...(groups.get(group) ?? []), blob]);
  }

  return [...groups].flatMap(([group, members]) =>
    keep.has(group) || members.some((blob) => blob.uploadedAt >= cutoff)
      ? []
      : members.map((blob) => blob.pathname),
  );
};
