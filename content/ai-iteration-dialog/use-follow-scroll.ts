import { useCallback, useEffect, useRef } from "react";
import { animate } from "motion/react";

/** Keeps a growing thread pinned to its end until the reader scrolls away. */
export const useFollowScroll = () => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const followRef = useRef(true);

  useEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;

    if (!viewport || !content) {
      return () => null;
    }

    let stopScroll = () => {
      viewport.scrollTop = viewport.scrollHeight;
    };

    let first = true;

    const toEnd = () => {
      if (!followRef.current) {
        return;
      }

      stopScroll();

      if (first) {
        first = false;

        return;
      }

      const scroll = animate(viewport.scrollTop, viewport.scrollHeight - viewport.clientHeight, {
        bounce: 0,
        onUpdate: (value) => {
          viewport.scrollTop = value;
        },
        type: "spring",
        visualDuration: 0.4,
      });

      stopScroll = () => {
        scroll.stop();
      };
    };

    const release = () => {
      stopScroll();
      followRef.current = false;
    };

    const catchUp = () => {
      if (viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop < 8) {
        followRef.current = true;
      }
    };

    const observer = new ResizeObserver(toEnd);
    observer.observe(content);
    observer.observe(viewport);
    viewport.addEventListener("wheel", release, { passive: true });
    viewport.addEventListener("touchmove", release, { passive: true });
    viewport.addEventListener("scroll", catchUp, { passive: true });

    return () => {
      stopScroll();
      observer.disconnect();
      viewport.removeEventListener("wheel", release);
      viewport.removeEventListener("touchmove", release);
      viewport.removeEventListener("scroll", catchUp);
    };
  }, []);

  const follow = useCallback(() => {
    followRef.current = true;
  }, []);

  return { contentRef, follow, viewportRef };
};
