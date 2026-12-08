import { cn } from "cn";

/**
 * A loading area as a still dotted wireframe. It marks the page as still pending, unless it stands
 * for a piece, such as a cover, that the page can be shown without.
 */
export const WireframeLoader = ({
  className,
  standsForPage = true,
}: {
  className?: string;
  standsForPage?: boolean;
}) => (
  <div
    aria-hidden="true"
    data-page-pending={standsForPage || undefined}
    className={cn("wireframe relative overflow-hidden", className)}
  >
    <div className="wireframe-field" />
    <div className="wireframe-frame" />
  </div>
);
