import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getWebsiteSettings,
  websiteSettingsSchema,
} from "../src/lib/website-settings";

test("legacy tenant settings receive a complete public website configuration", () => {
  const result = getWebsiteSettings({ unrelatedFeature: true });
  assert.equal(result.theme, "scissor");
  assert.equal(result.published, true);
  assert.ok(result.heroTitle);
});

test("partial and invalid stored fields do not discard valid tenant customizations", () => {
  const result = getWebsiteSettings({
    website: {
      theme: "sage",
      published: false,
      heroTitle: "My own salon",
      accent: "not-a-color",
      heroImage: "javascript:alert(1)",
    },
  });
  assert.equal(result.theme, "sage");
  assert.equal(result.published, false);
  assert.equal(result.heroTitle, "My own salon");
  assert.equal(result.accent, "#c6a477");
  assert.equal(result.heroImage, "");
});

test("website writes reject unsafe image protocols, credentials, colors and excessive galleries", () => {
  for (const heroImage of [
    "javascript:alert(1)",
    "http://example.com/image.jpg",
    "https://user:pass@example.com/image.jpg",
    "data:image/svg+xml,test",
  ]) {
    assert.equal(websiteSettingsSchema.safeParse({ heroImage }).success, false);
  }
  assert.equal(
    websiteSettingsSchema.safeParse({ accent: "red;display:none" }).success,
    false,
  );
  assert.equal(
    websiteSettingsSchema.safeParse({
      gallery: Array(9).fill("https://example.com/image.jpg"),
    }).success,
    false,
  );
  assert.equal(
    websiteSettingsSchema.safeParse({
      heroImage: "https://example.com/image.jpg",
    }).success,
    true,
  );
});

test("public configuration never returns unrelated workflow data", () => {
  const result = getWebsiteSettings({
    secret: "private",
    website: { secret: "private", theme: "rose" },
  });
  assert.equal(Object.hasOwn(result, "secret"), false);
  assert.equal(result.theme, "rose");
});

test("transformations require paired HTTPS photos and support Indian rupees", () => {
  const item = { title: "Haircut", beforeImage: "https://example.com/before.jpg", afterImage: "https://example.com/after.jpg" };
  const result = websiteSettingsSchema.parse({ currency: "INR", transformations: [item] });
  assert.equal(result.currency, "INR");
  assert.equal(result.transformations[0].title, "Haircut");
  assert.equal(websiteSettingsSchema.safeParse({ transformations: [{ ...item, afterImage: "" }] }).success, false);
  assert.equal(websiteSettingsSchema.safeParse({ transformations: Array(7).fill(item) }).success, false);
  assert.equal(getWebsiteSettings({website:{transformationsEnabled:false}}).transformationsEnabled, false);
});
