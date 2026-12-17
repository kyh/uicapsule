const requests = new EventTarget();

const FILTER = "filter";

/** Opens the header's search dialog on its filters, from anywhere on the page. */
export const requestSearchFilters = () => {
  requests.dispatchEvent(new Event(FILTER));
};

/** Calls `listener` whenever something asks for the search filters; returns the unsubscribe. */
export const onSearchFiltersRequest = (listener: () => void) => {
  requests.addEventListener(FILTER, listener);

  return () => {
    requests.removeEventListener(FILTER, listener);
  };
};
