/**
 * Deals items into columns in order, each to the shortest so far. `heightOf` is an estimate, as a
 * share of a column's width, known before anything loads: an item never changes column as its media
 * arrives.
 */
export const dealColumns = <T>(items: T[], count: number, heightOf: (item: T) => number) => {
  const columns = Array.from({ length: count }, () => ({ height: 0, items: new Array<T>() }));

  for (const item of items) {
    const [shortest] = columns.toSorted((a, b) => a.height - b.height);

    if (shortest) {
      shortest.items.push(item);
      shortest.height += heightOf(item);
    }
  }

  return columns.map((column) => column.items);
};
