"use client";
import { useActionState, useState } from "react";
import { TransformationEditor } from "@/components/transformation-editor";
import type { WebsiteSettings } from "@/lib/website-settings";
import { saveWebsite, type WebsiteSaveState } from "./actions";

const themes = [
  {
    id: "scissor",
    name: "Scissor",
    description: "Charcoal, warm metal, editorial type",
  },
  {
    id: "sage",
    name: "Botanical",
    description: "Soft cream and calming green",
  },
  { id: "rose", name: "Rose studio", description: "Warm blush and rich plum" },
];
export function WebsiteEditor({
  tenantId,
  settings,
}: {
  tenantId: string;
  settings: WebsiteSettings;
}) {
  const [state, action, pending] = useActionState(
    saveWebsite,
    {} as WebsiteSaveState,
  );
  const [theme, setTheme] = useState(settings.theme);
  const [accent, setAccent] = useState(settings.accent);
  return (
    <form action={action} className="website-editor">
      <input type="hidden" name="tenantId" value={tenantId} />
      <section className="website-admin-card website-admin-card-body">
        <h2>Look & feel</h2>
        <p>Choose a theme, then make it your own.</p>
        <fieldset className="website-theme-options">
          <legend className="sr-only">Website theme</legend>
          {themes.map((item) => (
            <label
              className={`website-theme-option ${theme === item.id ? "selected" : ""}`}
              key={item.id}
            >
              <input
                type="radio"
                name="theme"
                value={item.id}
                checked={theme === item.id}
                onChange={() => setTheme(item.id as WebsiteSettings["theme"])}
              />
              <span className={`website-theme-swatch ${item.id}`}>
                <strong>
                  Your salon.
                  <br />
                  Your style.
                </strong>
              </span>
              <strong>{item.name}</strong>
              <small>{item.description}</small>
            </label>
          ))}
        </fieldset>
        <label className="website-editor-color">
          Accent color
          <input
            type="color"
            name="accent"
            value={accent}
            onChange={(event) => setAccent(event.target.value)}
          />
          <span>{accent}</span>
        </label>
      </section>
      <section className="website-admin-card website-admin-card-body">
        <h2>Words that tell your story</h2>
        <div className="website-editor-fields">
          <label>
            Hero headline
            <input
              name="heroTitle"
              defaultValue={settings.heroTitle}
              maxLength={140}
              required
            />
          </label>
          <label>
            Hero introduction
            <textarea
              name="heroSubtitle"
              defaultValue={settings.heroSubtitle}
              maxLength={500}
              rows={3}
            />
          </label>
          <label>
            About heading
            <input
              name="aboutTitle"
              defaultValue={settings.aboutTitle}
              maxLength={160}
              required
            />
          </label>
          <label>
            About your salon
            <textarea
              name="aboutText"
              defaultValue={settings.aboutText}
              maxLength={2000}
              rows={5}
            />
          </label>
        </div>
      </section>
      <section className="website-admin-card website-admin-card-body">
        <h2>Photography</h2>
        <p>
          Use public HTTPS links to images you own or have permission to use.
          Leave blank for the default artwork.
        </p>
        <div className="website-editor-fields">
          <label>
            Hero image URL
            <input
              type="url"
              name="heroImage"
              defaultValue={settings.heroImage}
              placeholder="https://…"
              maxLength={2048}
            />
          </label>
          <label>
            About image URL
            <input
              type="url"
              name="aboutImage"
              defaultValue={settings.aboutImage}
              placeholder="https://…"
              maxLength={2048}
            />
          </label>
          <label className="website-editor-wide">
            Gallery images — one URL per line, up to 8
            <textarea
              name="gallery"
              defaultValue={settings.gallery.join("\n")}
              rows={5}
            />
          </label>
        </div>
      </section>
      <TransformationEditor settings={settings} />
      <section className="website-admin-card website-admin-card-body">
        <h2>Currency</h2>
        <label>
          Service price currency
          <select name="currency" defaultValue={settings.currency}>
            <option value="INR">Indian rupee (₹)</option>
            <option value="AED">UAE dirham (AED)</option>
          </select>
        </label>
        <p>Changes the displayed currency; it does not convert saved prices.</p>
      </section>
      <section className="website-admin-card website-admin-card-body">
        <h2>Publishing</h2>
        <label className="website-editor-checkbox">
          <input
            type="checkbox"
            name="published"
            defaultChecked={settings.published}
          />
          Make this website publicly available
        </label>
        <p>
          Salon name, contact details, services and branch hours come from the
          salon’s existing settings.
        </p>
      </section>
      <div className="website-editor-save">
        {state.error && (
          <p role="alert" className="website-editor-error">
            {state.error}
          </p>
        )}
        {state.success && <p role="status">{state.success}</p>}
        <button className="website-admin-primary" disabled={pending}>
          {pending ? "Saving…" : "Save website"}
        </button>
      </div>
    </form>
  );
}
