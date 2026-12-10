"use client";

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: ToggleSwitchProps) {
  const handleClick = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  const trackClasses = [
    "wh-ui-toggle__track",
    checked && "wh-ui-toggle__track--checked",
    disabled && "wh-ui-toggle__track--disabled",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <label className="wh-ui-toggle">
      {label && <span className="wh-ui-toggle__label">{label}</span>}
      <div className={trackClasses} onClick={handleClick} role="switch" aria-checked={checked}>
        <div className="wh-ui-toggle__thumb" />
      </div>
    </label>
  );
}
