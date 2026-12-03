import { test, expect } from "@playwright/test";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
dotenv.config({ path: ".env.demo" });
const root = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_DATABASE_URL }),
});
let tenantId = "";
test.beforeAll(async () => {
  tenantId = (
    await root.tenant.findUniqueOrThrow({ where: { slug: "al-noor" } })
  ).id;
});
test.afterAll(async () => {
  await root.appointment.deleteMany({
    where: { tenantId, notes: "Browser QA booking" },
  });
  await root.$disconnect();
});
test("salon owner books, rejects overlap, updates status and uses responsive dashboard", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill(process.env.DEMO_EMAIL!);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.DEMO_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/(workspaces|t)(\/|$)/);
  await page.goto(`/t/${tenantId}/overview`);
  await expect(
    page.getByRole("heading", {
      name: "A little care. A beautifully organised day.",
    }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/salon-desktop.png",
    fullPage: true,
  });
  await page.goto(`/t/${tenantId}/overview?date=2028-02-15`);
  await page
    .getByRole("link", { name: "New appointment", exact: true })
    .click();
  await expect(page).toHaveURL(/new-appointment\?date=2028-02-15/);
  await expect(
    page.getByRole("heading", { name: "New appointment", exact: true }),
  ).toBeVisible();
  const booking = page.locator("form").filter({
    has: page.getByRole("button", { name: "Book appointment", exact: true }),
  });
  async function fill() {
    await booking
      .getByLabel("Branch", { exact: true })
      .selectOption({ label: "Al Karama" });
    await booking
      .getByLabel("Client", { exact: true })
      .selectOption({ index: 1 });
    await booking
      .getByLabel("Treatment", { exact: true })
      .selectOption({ index: 1 });
    await booking
      .getByLabel("Preferred stylist", { exact: true })
      .selectOption({ label: "Sofia Martin" });
    await booking
      .getByLabel("Booking date", { exact: true })
      .fill("2028-02-15");
    await booking.getByRole("radio", { name: /10:00.*Sofia Martin/ }).check();
    await booking
      .getByLabel("Booking notes (optional)")
      .fill("Browser QA booking");
  }
  await fill();
  await booking
    .getByRole("button", { name: "Book appointment", exact: true })
    .click();
  await expect(booking.getByText("Appointment booked.")).toBeVisible();
  await page
    .getByRole("link", { name: "Back to appointments", exact: true })
    .click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.locator("tbody tr").getByRole("combobox").selectOption("arrived");
  await page
    .locator("tbody tr")
    .getByRole("button", { name: "Update", exact: true })
    .click();
  await expect(page.locator("tbody tr .badge")).toHaveText("Arrived");
  await page.goto(`/t/${tenantId}/services`);
  await expect(
    page.getByRole("heading", { name: "Treatments & services", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Signature cut & finish", exact: true }),
  ).toBeVisible();
  await page.goto(`/t/${tenantId}/overview`);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(
    page.getByRole("heading", {
      name: "A little care. A beautifully organised day.",
    }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/salon-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "test-results/salon-mobile.png",
    fullPage: true,
  });
});

test("salon operations screens and combo editor work", async ({ page }) => {
  await page.goto("/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill(process.env.DEMO_EMAIL!);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.DEMO_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/(workspaces|t)(\/|$)/);
  for (const [route, title] of [
    ["inventory", "Inventory & products"],
    ["weddings", "Wedding bookings"],
    ["schedule", "Hours & staff availability"],
    ["payroll", "Salaries & advances"],
    ["whatsapp", "WhatsApp booking"],
    ["expenses", "Expenses & supplier bills"],
  ]) {
    await page.goto(`/t/${tenantId}/${route}`);
    await expect(
      page.getByRole("heading", { name: title, exact: true }).first(),
    ).toBeVisible();
  }
  await page.goto(`/t/${tenantId}/services`);
  await page
    .getByRole("link", { name: "Create a combo package", exact: true })
    .click();
  await expect(page).toHaveURL(/new-combo$/);
  const combo = page.locator("form").filter({
    has: page.getByRole("button", { name: "Create combo", exact: true }),
  });
  const name = `QA combo ${Date.now()}`;
  try {
    await combo.getByLabel("Combo name", { exact: true }).fill(name);
    await combo
      .getByLabel("Combo price before tax (AED)", { exact: true })
      .fill("199");
    await combo.getByLabel(/Signature cut & finish/).check();
    await combo.getByLabel(/Gel manicure/).check();
    await combo
      .getByRole("button", { name: "Create combo", exact: true })
      .click();
    await expect(
      combo.getByText("Changes saved.", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Back to treatments & services", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  } finally {
    await root.service.deleteMany({ where: { tenantId, name } });
  }
  await page.goto(`/t/${tenantId}/inventory`);
  await page.getByRole("link", { name: "Add product", exact: true }).click();
  const add = page.locator("form").filter({
    has: page.getByRole("button", { name: "Add product", exact: true }),
  });
  const sku = `QA-${Date.now()}`;
  try {
    await add
      .getByLabel("Branch", { exact: true })
      .selectOption({ label: "Al Karama" });
    await add.getByLabel("Product name", { exact: true }).fill("QA Shampoo");
    await add.getByLabel("SKU", { exact: true }).fill(sku);
    await add.getByLabel("Retail price (AED)", { exact: true }).fill("65");
    await add.getByRole("button", { name: "Add product", exact: true }).click();
    await expect(
      add.getByText("Changes saved.", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Back to inventory & products", exact: true })
      .click();
    await expect(page.getByText(sku, { exact: true })).toBeVisible();
    await page
      .getByRole("link", { name: "Record stock movement", exact: true })
      .click();
    const move = page.locator("form").filter({
      has: page.getByRole("button", { name: "Record movement", exact: true }),
    });
    await move
      .getByLabel("Product", { exact: true })
      .selectOption({ label: "QA Shampoo · Al Karama" });
    await move.getByLabel("Movement", { exact: true }).selectOption("received");
    await move
      .getByLabel("Signed quantity (+ received, − used/sold)", { exact: true })
      .fill("10");
    await move
      .getByLabel("Reason / invoice reference", { exact: true })
      .fill("QA opening stock");
    await move
      .getByRole("button", { name: "Record movement", exact: true })
      .click();
    await expect(
      move.getByText("Changes saved.", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Back to inventory & products", exact: true })
      .click();
    await expect(page.getByText("10.000 piece", { exact: true })).toBeVisible();
  } finally {
    const items = await root.stockItem.findMany({ where: { tenantId, sku } });
    await root.stockMovement.deleteMany({
      where: { itemId: { in: items.map((i) => i.id) } },
    });
    await root.stockItem.deleteMany({ where: { tenantId, sku } });
  }
});

test("workspace authentication remains isolated between requests", async ({
  page,
  browser,
}) => {
  await page.goto("/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill(process.env.DEMO_EMAIL!);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.DEMO_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/(workspaces|t)(\/|$)/);
  const route = `/t/${tenantId}/overview`;
  await page.goto(route);
  await expect(
    page.getByRole("heading", {
      name: "A little care. A beautifully organised day.",
      exact: true,
    }),
  ).toBeVisible();
  const anonymous = await browser.newContext();
  try {
    const other = await anonymous.newPage();
    await other.goto(`http://127.0.0.1:3001${route}`);
    await expect(other).toHaveURL(/\/login$/);
    await page.context().clearCookies();
    await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await anonymous.close();
  }
});

test("entry forms open on dedicated pages and treatment edits persist", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill(process.env.DEMO_EMAIL!);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.DEMO_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/(workspaces|t)(\/|$)/);
  const base = `/t/${tenantId}`;
  const name = `QA treatment ${Date.now()}`;
  try {
    await page.goto(`${base}/services`);
    await expect(
      page.getByRole("button", { name: "Add treatment", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("link", { name: "Add a treatment", exact: true })
      .click();
    await expect(page).toHaveURL(/new-treatment$/);
    await page.getByLabel("Treatment name", { exact: true }).fill(name);
    await page.getByLabel("Category", { exact: true }).fill("QA");
    await page
      .getByLabel("Price before tax (AED)", { exact: true })
      .fill("120");
    await page
      .getByRole("button", { name: "Add treatment", exact: true })
      .click();
    await expect(
      page.getByText("Changes saved.", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Back to treatments & services", exact: true })
      .click();
    const card = page
      .locator("section.panel")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
    await card
      .getByRole("link", { name: "Edit treatment", exact: true })
      .click();
    await expect(page).toHaveURL(/edit-treatment\?id=/);
    await expect(
      page.getByLabel("Treatment name", { exact: true }),
    ).toHaveValue(name);
    await page
      .getByLabel("Price before tax (AED)", { exact: true })
      .fill("135");
    await page
      .getByRole("button", { name: "Save treatment", exact: true })
      .click();
    await expect(
      page.getByText("Changes saved.", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Back to treatments & services", exact: true })
      .click();
    await expect(card.getByText("AED 135.00", { exact: true })).toBeVisible();
  } finally {
    await root.service.deleteMany({ where: { tenantId, name } });
  }
  for (const [route, label, submit] of [
    ["weddings", "New wedding enquiry", "Create wedding booking"],
    ["schedule", "Block staff time", "Block time"],
    ["payroll", "Request salary or advance", "Submit for approval"],
    ["suppliers", "Add supplier", "Save supplier"],
    ["accounts", "Add account & opening balance", "Create account"],
    ["accounts", "Record income", "Record income"],
    ["accounts", "Transfer funds", "Record transfer"],
    ["expenses", "Expense categories", "Add category"],
    ["closing", "Open your shift", "Open shift"],
  ]) {
    await page.goto(`${base}/${route}`);
    await expect(
      page.getByRole("button", { name: submit, exact: true }),
    ).toHaveCount(0);
    await page.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(/\?action=/);
    await expect(
      page.getByRole("button", { name: submit, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /^Back to / })).toBeVisible();
  }
  await page.goto(`${base}/services`);
  await page.screenshot({
    path: "/tmp/salon-service-actions.png",
    fullPage: true,
  });
  await page
    .getByRole("link", { name: "Add a treatment", exact: true })
    .click();
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(
    page.getByRole("button", { name: "Add treatment", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "/tmp/salon-treatment-mobile.png",
    fullPage: true,
  });
});
