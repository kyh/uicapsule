/**
 * Where a key moves focus in a horizontal toolbar of `count` items, from the item at `current`
 * (the WAI-ARIA toolbar pattern): Left and Right step and wrap, Home and End jump to the ends.
 * Null for any other key, or an empty toolbar.
 */
export const toolbarTarget = (key: string, current: number, count: number) => {
  if (count === 0) {
    return null;
  }

  switch (key) {
    case "ArrowLeft": {
      return current <= 0 ? count - 1 : current - 1;
    }

    case "ArrowRight": {
      return current < 0 || current === count - 1 ? 0 : current + 1;
    }

    case "Home": {
      return 0;
    }

    case "End": {
      return count - 1;
    }

    default: {
      return null;
    }
  }
};
