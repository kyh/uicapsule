import { Switch as SwitchPrimitive } from "@base-ui/react/switch";

/** Flips a single setting, applied the moment it moves. */
export const Switch = ({
  checked,
  onCheckedChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) => (
  <SwitchPrimitive.Root
    checked={checked}
    className="v-switch"
    disabled={disabled}
    data-slot="switch"
    nativeButton
    onCheckedChange={(next) => {
      onCheckedChange(next);
    }}
    render={(props) => <button {...props} type="button" />}
  >
    <span className="v-switch-track">
      <SwitchPrimitive.Thumb className="v-switch-thumb" data-slot="switch-thumb" />
    </span>
    <span>{label}</span>
  </SwitchPrimitive.Root>
);
