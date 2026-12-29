"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "cn";

interface CanvasPictureProps {
  alt: string;
  onAspect: (aspect: number) => void;
  radius: number;
  src: string;
}

export const CanvasPicture = ({ alt, onAspect, radius, src }: CanvasPictureProps) => {
  const [status, setStatus] = useState<"failed" | "loading" | "ready">("loading");
  const isMissing = src === "" || status === "failed";

  return (
    <div
      className="relative size-full overflow-hidden bg-white shadow-[0_25px_50px_-12px_rgb(15_23_42/0.25)] ring-1 ring-slate-900/5"
      style={{ borderRadius: radius }}
    >
      {isMissing ? (
        <span className="flex size-full flex-col items-center justify-center gap-3 bg-slate-100 px-10 text-center text-lg text-slate-600">
          <ImageOff className="size-8" />
          {src === "" ? "No image" : alt}
        </span>
      ) : (
        <img
          alt={alt}
          draggable={false}
          src={src}
          className={cn(
            "size-full object-cover transition-opacity duration-300 motion-reduce:transition-none",
            status === "ready" ? "opacity-100" : "opacity-0",
          )}
          onError={() => {
            setStatus("failed");
          }}
          onLoad={({ currentTarget }) => {
            onAspect(currentTarget.naturalWidth / currentTarget.naturalHeight);
            setStatus("ready");
          }}
        />
      )}
    </div>
  );
};
