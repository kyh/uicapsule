import { ImagePlusIcon } from "lucide-react";
import { buttonVariants } from "@repo/ui/components/button";

/** Picks the image a search looks for. */
export const ScreenshotButton = ({
  label,
  onChoose,
  round = false,
}: {
  label: string;
  onChoose: (file?: File) => void;
  round?: boolean;
}) => (
  <label
    className={buttonVariants({
      className: "relative",
      size: round ? "icon-round" : "icon",
      variant: round ? "outline" : "quiet",
    })}
    title={label}
  >
    <ImagePlusIcon className={round ? "size-4" : "size-5"} />
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      aria-label={label}
      className="absolute inset-0 size-full cursor-pointer opacity-0"
      onChange={(event) => {
        onChoose(event.target.files?.[0]);
        event.target.value = "";
      }}
    />
  </label>
);
