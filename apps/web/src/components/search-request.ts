const requests = new EventTarget();

const OPEN = "open";

/** Opens the header's search panel from anywhere on the page. */
export const requestSearch = () => {
  requests.dispatchEvent(new Event(OPEN));
};

/** Calls `listener` whenever something asks for the search panel; returns the unsubscribe. */
export const onSearchRequest = (listener: () => void) => {
  requests.addEventListener(OPEN, listener);

  return () => {
    requests.removeEventListener(OPEN, listener);
  };
};
