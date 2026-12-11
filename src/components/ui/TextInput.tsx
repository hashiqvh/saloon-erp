"use client";

import type { ReactNode, InputHTMLAttributes } from "react";

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  state?: "default" | "focus" | "error";
  error?: string;
  leadingIcon?: ReactNode;
}

export function TextInput({
  label,
  state = "default",
  error,
  leadingIcon,
  className = "",
  ...props
}: TextInputProps) {
  const inputClasses = [
    "wh-ui-input",
    leadingIcon && "wh-ui-input--with-icon",
    (state === "error" || error) && "wh-ui-input--error",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="wh-ui-input-wrapper">
      {label && <label className="wh-ui-input-label">{label}</label>}
      <div className="wh-ui-input-container">
        {leadingIcon && <span className="wh-ui-input__icon">{leadingIcon}</span>}
        <input className={inputClasses} {...props} />
      </div>
      {error && <span className="wh-ui-input-error">{error}</span>}
    </div>
  );
}
