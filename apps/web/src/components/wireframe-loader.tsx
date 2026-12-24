import { cn } from "cn";

/** The band of light that crosses a field of dots, in a loader or under the footer. */
export const WireframeProbe = () => (
  <div className="wireframe-probe">
    <span />
  </div>
);

const Halves = ({ className }: { className: string }) => (
  <div className={className}>
    <span>
      <span>
        <span />
      </span>
    </span>
    <span>
      <span>
        <span />
      </span>
    </span>
  </div>
);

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
    <WireframeProbe />
    <Halves className="wireframe-frame" />
    <Halves className="wireframe-frame wireframe-heads" />
  </div>
);
