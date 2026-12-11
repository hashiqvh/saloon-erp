import type { ReactNode } from "react";

export function Heading({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
      </div>
      {children && (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {children}
        </div>
      )}
    </div>
  );
}

export function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        {description && (
          <p
            style={{
              marginTop: 2,
              color: "var(--muted)",
              fontSize: 13,
              marginBottom: 0,
            }}
          >
            {description}
          </p>
        )}
      </div>
      <div className="panel-body">{children}</div>
    </section>
  );
}

export function Field({
  label,
  name,
  value,
  type = "text",
  required = true,
  placeholder,
}: {
  label: string;
  name: string;
  value?: string | null;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="field">
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value ?? ""}
        required={required}
        placeholder={placeholder}
      />
    </label>
  );
}

export function Hidden({ name, value }: { name: string; value: string }) {
  return <input type="hidden" name={name} value={value} />;
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "2px 8px",
        borderRadius: 6,
        background: "var(--soft)",
        fontSize: 11,
        fontWeight: 600,
      }}
    >
      {children}
    </span>
  );
}
