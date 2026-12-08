import { cn } from "cn";

/**
 * A loading area as a dotted wireframe, drawing itself while `active`. It marks the page as still
 * pending, unless it stands for a piece, such as a cover, that the page can be shown without.
 */
export const WireframeLoader = ({
  active = true,
  className,
  standsForPage = true,
}: {
  active?: boolean;
  className?: string;
  standsForPage?: boolean;
}) => (
  <div
    aria-hidden="true"
    data-active={active}
    data-page-pending={standsForPage || undefined}
    className={cn("wireframe relative overflow-hidden", className)}
  >
    <div className="wireframe-field" />
    <div className="wireframe-probe" />
    <div className="wireframe-frame" />
    <div className="wireframe-heads" />
  </div>
);
