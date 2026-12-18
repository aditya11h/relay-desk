import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { setup } from "./harness.js";
import { Item, today } from "../server/db.js";
import { samples } from "../server/fixtures.js";
const env = await setup();
let browser;
try {
  await Item.insertMany(samples());
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  const context = await browser.newContext({
    viewport: { width: 1360, height: 1060 },
  });
  const page = await context.newPage();
  context.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const rows = page.locator("article");
  const field = (name) => page.getByLabel(name);
  const capture = async (name) => {
    if (process.env.CAPTURE === "1") {
      await mkdir("docs", { recursive: true });
      await page.screenshot({ path: "docs/" + name + ".png", fullPage: true });
    }
  };
  await page.goto(env.url);
  await rows.first().waitFor();
  assert.equal(await rows.count(), 8);
  await capture("inventory");
  await page.getByRole("button", { name: /Overdue/ }).click();
  assert.equal(await rows.count(), 1);
  await field("Search inventory").fill("nobody");
  await button("Clear filters").click();
  await field("Filter category").selectOption("Camera");
  assert.equal(await rows.count(), 2);
  await field("Filter category").selectOption("");
  await button("Add item").click();
  await field("Item name").fill("Demo camera");
  await field("Asset tag").fill("rd-101");
  const submit = page.locator("dialog .primary");
  await submit.click();
  await page.getByRole("alert").waitFor();
  await field("Asset tag").fill("TEST-1");
  await submit.click();
  const row = rows.filter({ hasText: "Demo camera" });
  await row.getByText("Check out").click();
  await field("Borrower").fill("Morgan West");
  await field("Due date").fill(today());
  await submit.click();
  await row.getByText("Morgan West").waitFor();
  await page.reload();
  await field("Search inventory").fill("morgan");
  await row.getByText("Today").waitFor();
  assert.equal(await rows.count(), 1);
  await page.setViewportSize({ width: 390, height: 850 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await capture("mobile");
  const stale = await page.context().newPage();
  await stale.goto(env.url);
  await stale
    .locator("article")
    .filter({ hasText: "Demo camera" })
    .getByText("Return")
    .click();
  await row.getByText("Return").click();
  await button("Confirm return").click();
  await row.getByText("Available").waitFor();
  await button("History for Demo camera").click();
  await page.locator("dialog").getByText("Morgan West").waitFor();
  await button("Close").click();
  await row.getByText("Check out").click();
  await field("Borrower").fill("New borrower");
  await field("Due date").fill(today());
  await submit.click();
  await row.getByText("New borrower").waitFor();
  await stale.getByText("Confirm return").click();
  await stale.getByRole("alert").waitFor();
  await stale.getByText("Refresh inventory").click();
  await stale.getByText("New borrower").waitFor();
  assert.equal(
    (await Item.findOne({ tag: "TEST-1" })).current.borrower,
    "New borrower",
  );
  await stale.close();
  assert.equal((await Item.findOne({ tag: "TEST-1" })).history.length, 1);
  await page.route("**/api/items", (route) => route.abort(), { times: 1 });
  await button("Refresh").click();
  await page.getByRole("alert").waitFor();
  await button("Refresh").click();
  await row.waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "UI passed: filters, duplicate recovery, checkout, reload, mobile return, history, network recovery",
  );
} finally {
  await browser?.close();
  await env.close();
}
