"use client";

import { Search } from "lucide-react";
import type { InputHTMLAttributes } from "react";

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}

export function SearchInput({
  placeholder = "Search...",
  value,
  onChange,
  className = "",
  ...props
}: SearchInputProps) {
  return (
    <div className={`wh-ui-search ${className}`.trim()}>
      <span className="wh-ui-search__icon">
        <Search size={16} strokeWidth={2} />
      </span>
      <input
        type="search"
        className="wh-ui-search__input"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
    </div>
  );
}
