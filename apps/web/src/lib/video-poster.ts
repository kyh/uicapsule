const nextEvent = async (video: HTMLVideoElement, name: "loadeddata" | "seeked") =>
  // oxlint-disable-next-line promise/avoid-new -- a media element reports loading only through events
  await new Promise((resolve, reject) => {
    video.addEventListener(name, resolve, { once: true });
    video.addEventListener("error", reject, { once: true });
  });

/** A JPEG still from early in a video, or null when it can't be read or comes out over `maxBytes`. */
export const posterFrom = async (file: File, maxBytes: number) => {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");

  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;

  try {
    await nextEvent(video, "loadeddata");

    const seeked = nextEvent(video, "seeked");

    video.currentTime = Math.min(0.5, video.duration / 2 || 0);
    await seeked;

    const canvas = new OffscreenCanvas(video.videoWidth, video.videoHeight);

    canvas.getContext("2d")?.drawImage(video, 0, 0);

    const blob = await canvas.convertToBlob({ quality: 0.85, type: "image/jpeg" });

    return blob.size <= maxBytes ? new File([blob], "poster.jpg", { type: "image/jpeg" }) : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
};
