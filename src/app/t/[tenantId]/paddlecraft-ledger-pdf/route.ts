import { tenantAccess, rateLimit } from "@/lib/auth";
import { ledgerRows, dateRange, type DateFilter } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { chromium } from "playwright-core";

export const runtime = "nodejs";

const escape = (v: unknown) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

function fmt(d: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

const kindLabels: Record<string, string> = {
  service_complete: "Service completed",
  shop_opened: "Shop opened",
  shop_closed: "Shop closed",
  customer_in: "Customer arrived",
  page_view: "Page viewed",
};

const filterLabels: Record<string, string> = {
  daily: "Today",
  weekly: "This Week",
  monthly: "This Month",
  yearly: "This Year",
  all: "All Time",
};

const categoryLabels: Record<string, string> = {
  financial: "Financial Ledger",
  activity: "Activity Ledger",
  all: "Full Ledger",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ tenantId: string }> },
) {
  try {
    const { tenantId } = await params;
    const url = new URL(request.url);
    const branchId = url.searchParams.get("branch") ?? "";
    const filter = (url.searchParams.get("filter") ?? "monthly") as DateFilter;
    const category = (url.searchParams.get("category") ?? "financial") as
      | "financial"
      | "activity"
      | "all";

    const doc = await tenantAccess(tenantId, "finance.view", false, async (tx, ctx) => {
      await rateLimit(`pdf:${ctx.userId}`, 120);
      const branch = await tx.branch.findUniqueOrThrow({
        where: { tenantId_id: { tenantId, id: branchId } },
      });
      const { rows, financialTotal } = await ledgerRows(
        db,
        tenantId,
        branchId,
        filter,
        category,
      );
      const range = dateRange(filter);
      const periodLabel = range
        ? `${fmt(range.from)} – ${fmt(new Date(range.to.getTime() - 1))}`
        : "All Time";

      const logo = ctx.tenant.logo
        ? `data:${ctx.tenant.logoType};base64,${Buffer.from(ctx.tenant.logo).toString("base64")}`
        : null;

      return { tenant: ctx.tenant, branch, rows, financialTotal, periodLabel, logo };
    });

    const rowsHtml = doc.rows
      .map(
        (r) =>
          `<tr><td>${escape(fmt(r.createdAt))}</td><td>${escape(kindLabels[r.kind] ?? r.kind)}</td><td>${escape(r.description)}</td><td>${escape(r.ref || "—")}</td><td class="num">${r.amount ? `₹${Number(r.amount).toLocaleString("en-IN")}` : "—"}</td></tr>`,
      )
      .join("");

    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Ledger</title><style>*{box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:11px;color:#25262a;margin:0}header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #34363a;padding-bottom:12px;margin-bottom:12px}.logo{max-height:52px;max-width:100px;object-fit:contain}h1{font-size:20px;margin:0 0 4px}h2{font-size:13px;margin:0}p{margin:4px 0}table{width:100%;border-collapse:collapse;font-size:11px}th{background:#f3f4f6;text-align:left;padding:7px 5px;border-bottom:1px solid #d4d4d8}td{vertical-align:top;border-bottom:1px solid #e5e7eb;padding:6px 5px;overflow-wrap:anywhere}.num{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:bold;border-top:2px solid #34363a}.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;background:#f5f5f6;padding:10px;margin-bottom:14px}.meta strong{display:block}footer{border-top:1px solid #e5e7eb;margin-top:16px;padding-top:8px;font-size:9px;color:#646770}</style></head><body><header><div>${doc.logo ? `<img class="logo" src="${escape(doc.logo)}" alt="Logo">` : ""}<h2>${escape(doc.tenant.name)}</h2><p>${escape(doc.tenant.address)}</p><p>${escape(doc.tenant.phone)}</p></div><div style="text-align:right"><h1>Ledger Report</h1><p>${escape(doc.branch.name)}</p></div></header><div class="meta"><div><strong>Period</strong>${escape(doc.periodLabel)}</div><div><strong>Filter</strong>${escape(filterLabels[filter] ?? filter)}</div><div><strong>Category</strong>${escape(categoryLabels[category] ?? category)}</div></div><table><thead><tr><th>Date &amp; Time</th><th>Event</th><th>Description</th><th>Reference</th><th class="num">Amount (₹)</th></tr></thead><tbody>${rowsHtml}</tbody>${doc.financialTotal !== "0.00" ? `<tfoot><tr><td colspan="4">Total collected</td><td class="num">₹${Number(doc.financialTotal).toLocaleString("en-IN")}</td></tr></tfoot>` : ""}</table><footer>Generated ${new Date().toISOString()} · WaitHere.Paddlecraft</footer></body></html>`;

    let browser;
    try {
      browser = await chromium.launch({
        executablePath:
          process.env.CHROME_PATH ??
          (process.platform === "darwin"
            ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
            : "/usr/bin/chromium"),
        headless: true,
        args: process.env.PDF_NO_SANDBOX === "true" ? ["--no-sandbox"] : [],
      });
      const page = await browser.newPage();
      await page.route("**/*", (route) => route.abort());
      await page.setContent(html, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const pdf = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: { top: "14mm", right: "14mm", bottom: "20mm", left: "14mm" },
        displayHeaderFooter: true,
        headerTemplate: "<span></span>",
        footerTemplate:
          '<div style="font-size:9px;text-align:center;width:100%;color:#646770"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      });

      const filename = `ledger-${filter}-${category}-${new Date().toISOString().slice(0, 10)}.pdf`;
      return new Response(new Uint8Array(pdf), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "private, no-store",
        },
      });
    } finally {
      await browser?.close();
    }
  } catch (e) {
    console.error("Ledger PDF error", e instanceof Error ? e.message : e);
    return new Response("Unable to generate PDF.", { status: 500 });
  }
}
