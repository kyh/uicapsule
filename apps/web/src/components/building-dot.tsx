/**
 * A reference with a build under way, as a small green dot beside its name. Its halo pulses, and
 * holds still for reduced motion; the label is there for screen readers and on hover. Only the
 * UICapsule agent's builds are ever under way: the owner's own agent records a build once published.
 */
export const BuildingDot = () => {
  const label = "UICapsule agent is building";

  return (
    <span className="relative flex size-2 shrink-0" title={label}>
      <span className="absolute inset-0 rounded-full bg-emerald-500 opacity-75 motion-safe:animate-ping" />
      <span className="relative size-2 rounded-full bg-emerald-500" />
      <span className="sr-only">{label}</span>
    </span>
  );
};

/**
 * A reference still settling after its save, `saved` or `enriching` (its media arriving, its name and
 * tags being picked),
 * as a small grey dot beside its name that pulses like `BuildingDot`.
 */
export const SettlingDot = () => (
  <span className="relative flex size-2 shrink-0" title="Filling in">
    <span className="bg-muted-foreground/60 absolute inset-0 rounded-full opacity-75 motion-safe:animate-ping" />
    <span className="bg-muted-foreground/60 relative size-2 rounded-full" />
    <span className="sr-only">Filling in</span>
  </span>
);
