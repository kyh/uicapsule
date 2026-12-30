import type { ReactNode } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";

/** Something picked for a search; a click takes it out again. */
export const RemovableChip = ({
  label,
  onRemove,
  children,
}: {
  label: string;
  onRemove: () => void;
  children: ReactNode;
}) => (
  <Button variant="outline" size="xs" aria-label={`Remove ${label}`} onClick={onRemove}>
    {children}
    <XIcon data-icon="inline-end" />
  </Button>
);
