"use client";

import { useEffect } from "react";
import type { RefObject } from "react";

const play = async (video: HTMLVideoElement) => {
  try {
    await video.play();
  } catch (error) {
    if (!(error instanceof DOMException)) {
      throw error;
    }
  }
};

/**
 * Plays the video while `playing` holds and pauses it otherwise. A refused autoplay or a play
 * interrupted by a pause rejects with a DOMException, which is expected and ignored.
 */
export const useVideoPlayback = (ref: RefObject<HTMLVideoElement | null>, playing: boolean) => {
  useEffect(() => {
    const video = ref.current;

    if (video === null) {
      return;
    }

    if (playing) {
      void play(video);
    } else {
      video.pause();
    }
  }, [playing, ref]);
};
