"use client";
import { useState } from "react";
import type { WebsiteSettings, Transformation } from "@/lib/website-settings";
export function TransformationEditor({
  settings,
}: {
  settings: WebsiteSettings;
}) {
  const [items, setItems] = useState(settings.transformations);
  function update(index: number, key: keyof Transformation, value: string) {
    setItems(
      items.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    );
  }
  return (
    <section className="website-admin-card website-admin-card-body">
      <h2>Before & after</h2>
      <label className="website-editor-checkbox">
        <input
          type="checkbox"
          name="transformationsEnabled"
          defaultChecked={settings.transformationsEnabled}
        />
        Show transformations section
      </label>
      <p>
        Add up to six results using photos you have permission to publish.
        Without your photos, the section shows one clearly labelled style
        example.
      </p>
      <input
        type="hidden"
        name="transformations"
        value={JSON.stringify(items)}
      />
      {items.map((item, index) => (
        <fieldset
          key={index}
          style={{ border: "1px solid #ddd", padding: 20, margin: "20px 0" }}
        >
          <legend>Transformation {index + 1}</legend>
          <div className="website-editor-fields">
            {(
              [
                ["title", "Title"],
                ["beforeImage", "Before photo URL"],
                ["afterImage", "After photo URL"],
                ["description", "Description"],
                ["service", "Service"],
                ["duration", "Time in chair"],
                ["stylist", "Stylist"],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  type={key.endsWith("Image") ? "url" : "text"}
                  value={item[key]}
                  onChange={(e) => update(index, key, e.target.value)}
                  required={["title", "beforeImage", "afterImage"].includes(
                    key,
                  )}
                  maxLength={
                    key.endsWith("Image")
                      ? 2048
                      : key === "description"
                        ? 600
                        : 100
                  }
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            className="website-admin-secondary"
            onClick={() => setItems(items.filter((_, i) => i !== index))}
          >
            Remove transformation
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="website-admin-secondary"
        disabled={items.length >= 6}
        onClick={() =>
          setItems([
            ...items,
            {
              title: "",
              beforeImage: "",
              afterImage: "",
              description: "",
              service: "",
              duration: "",
              stylist: "",
            },
          ])
        }
      >
        Add transformation
      </button>
    </section>
  );
}
