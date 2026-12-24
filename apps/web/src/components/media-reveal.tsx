"use client";

import { useRef, useState } from "react";
import type { Ref } from "react";
import Image from "next/image";
import { cn } from "cn";
import { useInView } from "@repo/ui/hooks/use-in-view";
import { useReducedMotion } from "@repo/ui/hooks/use-reduced-motion";
import { useVideoPlayback } from "@repo/ui/hooks/use-video-playback";

import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { PREVIEW_ALLOW, PREVIEW_SANDBOX } from "#/lib/preview-protocol.ts";

type FrameType = "local" | "remote";

const frameSandbox = (type: FrameType) =>
  type === "remote" ? "allow-scripts allow-same-origin" : PREVIEW_SANDBOX;

const frameAllow = (type: FrameType) => (type === "local" ? PREVIEW_ALLOW : undefined);

interface MediaRevealProps {
  className?: string;
  image?: string;
  video?: string;
  iframe?: { src: string; title: string; type: FrameType };
  frameRef?: Ref<HTMLIFrameElement>;
  unoptimized?: boolean;
}

export const MediaReveal = ({
  className,
  image,
  video,
  iframe,
  frameRef,
  unoptimized,
}: MediaRevealProps) => {
  const { ref: rootRef, inView, seen } = useInView<HTMLDivElement>();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useVideoPlayback(videoRef, inView && !prefersReducedMotion);

  const [hasIframe, setHasIframe] = useState(Boolean(iframe));

  if (Boolean(iframe) !== hasIframe) {
    setHasIframe(Boolean(iframe));

    if (iframe) {
      setReady(false);
    }
  }

  return (
    <div ref={rootRef} className={cn("bg-muted relative overflow-hidden", className)}>
      {image !== undefined && image !== "" && seen && (
        <Image
          className="absolute inset-0 h-full w-full object-cover"
          src={image}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, 50vw"
          unoptimized={unoptimized}
          onLoad={() => {
            setReady(true);
          }}
        />
      )}
      {video !== undefined && video !== "" && seen && (
        <video
          ref={videoRef}
          preload="auto"
          className="absolute inset-0 h-full w-full object-cover"
          loop
          muted
          playsInline
          onLoadedData={() => {
            setReady(true);
          }}
          onCanPlay={() => {
            setReady(true);
          }}
        >
          <source src={video} type="video/mp4" />
        </video>
      )}
      {iframe && seen && (
        <iframe
          ref={frameRef}
          className="bg-background absolute inset-0 h-full w-full"
          title={iframe.title}
          src={iframe.src}
          sandbox={frameSandbox(iframe.type)}
          allow={frameAllow(iframe.type)}
          referrerPolicy="no-referrer"
          onLoad={() => {
            setReady(true);
          }}
        />
      )}
      <div
        aria-hidden
        data-open={ready}
        className="wireframe-cover pointer-events-none absolute inset-0"
      >
        <div>
          <div className="bg-background">
            <WireframeLoader
              active={inView && !ready}
              standsForPage={false}
              className={cn("absolute", iframe ? "inset-3" : "inset-0")}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
