import Image from "next/image";

import type { Attachment } from "./attachments.ts";

export const AttachmentMedia = ({
  attachment,
  autoPlay = false,
}: {
  attachment: Attachment;
  autoPlay?: boolean;
}) => {
  if (attachment.kind === "video") {
    return (
      <video
        src={attachment.previewUrl}
        className="size-full object-cover"
        autoPlay={autoPlay}
        muted
        loop={autoPlay}
        playsInline={autoPlay}
      />
    );
  }

  return (
    <Image
      src={attachment.previewUrl}
      alt=""
      width={480}
      height={480}
      unoptimized
      className="size-full object-cover"
    />
  );
};
