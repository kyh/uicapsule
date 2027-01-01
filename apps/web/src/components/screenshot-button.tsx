import { ImagePlusIcon } from "lucide-react";
import { buttonVariants } from "@repo/ui/components/button";

/** Picks the image a search looks for. */
export const ScreenshotButton = ({
  label,
  onChoose,
}: {
  label: string;
  onChoose: (file?: File) => void;
}) => (
  <label
    className={buttonVariants({
      className: "relative -mr-(--pad-icon) [--icon:--spacing(5)]",
      size: "icon",
      variant: "quiet",
    })}
    title={label}
  >
    <ImagePlusIcon />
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
