import { useRef } from "react";
import { useInView } from "@repo/ui/hooks/use-in-view";
import { useReducedMotion } from "@repo/ui/hooks/use-reduced-motion";
import { useVideoPlayback } from "@repo/ui/hooks/use-video-playback";
import { cn } from "cn";

import type { GalleryCover } from "./gallery-schema.ts";

const CoverVideo = ({ poster, url }: { poster: string; url: string }) => {
  const { inView, ref } = useInView<HTMLDivElement>();
  const videoRef = useRef<HTMLVideoElement>(null);
  const playable = !useReducedMotion();

  useVideoPlayback(videoRef, inView && playable);

  return (
    <div ref={ref} className="absolute inset-0">
      {playable ? (
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          loop
          muted
          playsInline
          poster={poster}
          preload={inView ? "auto" : "none"}
          src={url}
        />
      ) : (
        <img alt="" className="h-full w-full object-cover" loading="lazy" src={poster} />
      )}
    </div>
  );
};

/** A component's cover, the gallery card's media: a looping trailer that plays only while on screen. */
export const CoverMedia = ({
  className,
  cover,
}: {
  className?: string;
  cover: GalleryCover | undefined;
}) => (
  <div className={cn("bg-muted relative aspect-video w-full overflow-hidden", className)}>
    {cover?.type === "video" && <CoverVideo poster={cover.poster} url={cover.url} />}
    {cover?.type === "image" && (
      <img
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        loading="lazy"
        src={cover.url}
      />
    )}
  </div>
);
