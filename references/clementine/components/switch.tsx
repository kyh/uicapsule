import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import "./switch.css";

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  hideLabel?: boolean;
  description?: string;
}

export const Switch = ({
  checked,
  onCheckedChange,
  label,
  hideLabel = false,
  description,
}: SwitchProps) => (
  <SwitchPrimitive.Root
    checked={checked}
    aria-label={hideLabel ? label : undefined}
    className="cl-switch"
    data-bare={hideLabel || undefined}
    data-slot="switch"
    nativeButton
    onCheckedChange={(next) => {
      onCheckedChange(next);
    }}
    render={(props) => <button {...props} type="button" />}
  >
    {hideLabel ? null : (
      <span className="cl-check__text">
        <span>{label}</span>
        {description !== undefined && description !== "" ? (
          <span className="cl-check__desc">{description}</span>
        ) : null}
      </span>
    )}
    <span aria-hidden className="cl-switch__track">
      <SwitchPrimitive.Thumb className="cl-switch__thumb" data-slot="switch-thumb" />
    </span>
  </SwitchPrimitive.Root>
);
