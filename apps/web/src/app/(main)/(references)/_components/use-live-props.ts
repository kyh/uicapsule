import { useCallback, useReducer } from "react";

import type { ControlValue, PreviewControls } from "#/lib/preview-controls.ts";
import { livePropsFor, reduceLiveProps } from "./live-props-state.ts";

/**
 * The live prop values for the preview frame of `slug`, or null when the active preview is not a
 * local frame (a remote one never announces controls, so it has none). Values survive a re-ready
 * of the same slug (a reload or HMR re-run) and start over at the defaults on another slug.
 */
export const useLiveProps = (slug: string | null) => {
  const [session, dispatch] = useReducer(reduceLiveProps, null);

  const onControlsChange = useCallback(
    (controls: PreviewControls | null) => {
      if (slug !== null) {
        dispatch({ controls, slug, type: "announce" });
      }
    },
    [slug],
  );

  const setValue = useCallback((name: string, value: ControlValue) => {
    dispatch({ name, type: "set", value });
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: "reset" });
  }, []);

  return { onControlsChange, props: livePropsFor(slug, session), reset, setValue };
};
