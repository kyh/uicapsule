import { cn } from "cn";

/** A loading area drawn as a dotted wireframe. It animates only while `active`. */
export const WireframeLoader = ({
  active = true,
  className,
}: {
  active?: boolean;
  className?: string;
}) => (
  <div
    aria-hidden="true"
    data-active={active}
    className={cn("wireframe relative overflow-hidden", className)}
  >
    <div className="wireframe-field" />
    <div className="wireframe-probe" />
    <div className="wireframe-frame" />
    <div className="wireframe-heads" />
  </div>
);
