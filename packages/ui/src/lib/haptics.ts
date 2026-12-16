import { WebHaptics } from "web-haptics";
import type { HapticInput } from "web-haptics";

let shared: WebHaptics | undefined;

/**
 * Plays a haptic through one page-wide `WebHaptics`. Its iOS fallback appends a hidden switch to
 * the body on first use, so an instance per button (what `useWebHaptics` makes) left one per
 * button ever pressed.
 */
export const triggerHaptic = async (input: HapticInput) => {
  shared ??= new WebHaptics();

  await shared.trigger(input);
};
