"use client";

import { useEffect, useRef, useState } from "react";

type Visibility = "hidden" | "seen" | "visible";

/**
 * Whether the element is within `rootMargin` of the viewport (`inView`), and whether it ever has
 * been (`seen`), so media can load once and still pause off screen.
 */
export const useInView = <T extends Element>(rootMargin = "200px") => {
  const ref = useRef<T>(null);
  const [visibility, setVisibility] = useState<Visibility>("hidden");

  useEffect(() => {
    const element = ref.current;

    if (element === null) {
      return () => null;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);

        setVisibility((previous) => {
          if (visible) {
            return "visible";
          }

          return previous === "hidden" ? "hidden" : "seen";
        });
      },
      { rootMargin },
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [rootMargin]);

  return { inView: visibility === "visible", ref, seen: visibility !== "hidden" };
};
