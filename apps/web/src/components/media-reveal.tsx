"use client";

import { useEffect, useRef, useState } from "react";
import type { Ref } from "react";
import Image from "next/image";
import { useReducedMotion } from "motion/react";
import { cn } from "cn";
import { noop } from "@tanstack/react-query";

import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { PREVIEW_ALLOW, PREVIEW_SANDBOX } from "#/lib/preview-protocol.ts";

const useInView = (rootMargin = "200px") => {
  const ref = useRef<HTMLDivElement>(null);
  const [visibility, setVisibility] = useState<"hidden" | "visible" | "seen">("hidden");
  useEffect(() => {
    const el = ref.current;

    if (!el || !("IntersectionObserver" in window)) {
      setVisibility("visible");

      return noop;
    }

    const io = new IntersectionObserver(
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

    io.observe(el);

    return () => {
      io.disconnect();
    };
  }, [rootMargin]);

  return { loaded: visibility !== "hidden", ref, visible: visibility === "visible" };
};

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
  /** Called with the image or video's own width / height once it is known. */
  onRatio?: (ratio: number) => void;
  unoptimized?: boolean;
}

export const MediaReveal = ({
  className,
  image,
  video,
  iframe,
  frameRef,
  onRatio,
  unoptimized,
}: MediaRevealProps) => {
  const { ref: rootRef, visible, loaded } = useInView();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const element = videoRef.current;

    if (!element) {
      return;
    }

    if (visible && prefersReducedMotion !== true) {
      const play = async () => {
        try {
          await element.play();
        } catch (error) {
          if (!(error instanceof DOMException)) {
            throw error;
          }
        }
      };

      void play();
    } else {
      element.pause();
    }
  }, [visible, prefersReducedMotion]);

  const [hasIframe, setHasIframe] = useState(Boolean(iframe));

  if (Boolean(iframe) !== hasIframe) {
    setHasIframe(Boolean(iframe));

    if (iframe) {
      setReady(false);
    }
  }

  return (
    <div ref={rootRef} className={cn("bg-muted relative overflow-hidden", className)}>
      {image !== undefined && image !== "" && loaded && (
        <Image
          className="absolute inset-0 h-full w-full object-cover"
          src={image}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, 50vw"
          unoptimized={unoptimized}
          onLoad={({ currentTarget }) => {
            onRatio?.(currentTarget.naturalWidth / currentTarget.naturalHeight);
            setReady(true);
          }}
        />
      )}
      {video !== undefined && video !== "" && loaded && (
        <video
          ref={videoRef}
          preload="auto"
          className="absolute inset-0 h-full w-full object-cover"
          loop
          muted
          playsInline
          onLoadedMetadata={({ currentTarget }) => {
            onRatio?.(currentTarget.videoWidth / currentTarget.videoHeight);
          }}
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
      {iframe && loaded && (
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
        className={cn(
          "bg-background pointer-events-none absolute inset-0 transition-opacity duration-300 ease-out motion-reduce:transition-none",
          ready && "opacity-0",
        )}
      >
        <WireframeLoader
          standsForPage={false}
          className={cn("absolute", iframe ? "inset-3" : "inset-0")}
        />
      </div>
    </div>
  );
};
