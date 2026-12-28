import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildFleet } from "./fleet.js";
const flights = JSON.parse(readFileSync("flights.json"));
const fleet = buildFleet(flights);
assert.equal(fleet.length, 20);
assert.equal(new Set(fleet.flatMap((g) => g.rows)).size, 78);
assert.equal(flights.length, 79);
assert.ok(flights.every((f) => f.date <= "2026-12-28"));
assert.equal(fleet.find((g) => g.aircraft.includes("CRJ")).rows.length, 6);
for (const group of fleet) {
  assert.deepEqual(
    group.rows,
    flights
      .filter(
        (f) =>
          group.airline === f.airline &&
          group.aircraft === f.aircraft,
      )
      .reverse(),
  );
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 760 },
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto(process.env.APP_URL || "http://localhost:5173");
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(-800));
  });
  await page.waitForSelector(".label", { state: "attached", timeout: 8000 });
  await page.screenshot({ path: "/tmp/hangar.jpg" });
  assert.equal(await page.locator(".label").count(), 20);
  const settled = () => page.waitForSelector("#scene:not([data-moving])");
  const settings = page.getByRole("button", { name: "Settings", exact: true });
  const tags = page.getByRole("checkbox", { name: "Aircraft labels" });
  const label = page.locator(".label:visible").first();
  const selectedLabel = await label.textContent();
  await label.click();
  await page.waitForSelector("#scene[data-moving]", { timeout: 2000 });
  await page.mouse.move(400, 320);
  await page.mouse.wheel(0, 100);
  await settled();
  await settings.click();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.waitForSelector("#scene[data-moving]");
  await settled();
  await page.waitForSelector(".label:visible");
  const visibleLabels = page.locator(".label:visible");
  assert.deepEqual(await visibleLabels.allTextContents(), [selectedLabel]);
  await page.locator(".row").first().click();
  assert.deepEqual(await visibleLabels.allTextContents(), [selectedLabel]);
  await settings.click();
  await tags.uncheck();
  await page.click("#close");
  assert.equal(await visibleLabels.count(), 0);
  await settings.click();
  await tags.check();
  assert.ok(await visibleLabels.count() > 1);
  await page.keyboard.press("Escape");
  assert.equal(await settings.getAttribute("aria-expanded"), "false");
  await page.getByRole("button", { name: "Aircrafts", exact: true }).click();
  assert.equal(await page.locator("aside h2").textContent(), "20 airplanes");
  assert.equal(await page.locator("aside").getByRole("button", { name: "Overview" }).count(), 0);
  await settings.click();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page.waitForSelector("#scene[data-moving]");
  await settled();
  await page.screenshot({ path: "/tmp/fleet.jpg" });
  await page.mouse.click(344, 359);
  await settled();
  await page.screenshot({ path: "/tmp/close.jpg" });
  assert.equal(await page.locator("h2").textContent(), "Boeing 737-800");
  assert.equal(await page.locator(".row").count(), 17);
  await page.click("#close");
  await page.click("#fleet");
  await page.locator(".group").first().click();
  assert.equal(await page.locator("#rows .row").count(), 17);
  await page.locator(".row").first().click();
  await page.click("#return");
  assert.equal(await page.locator(".row").count(), 17);
  await page.click("#close");
  await page.getByRole("button", { name: "Flights", exact: true }).click();
  assert.equal(await page.locator(".row").count(), flights.length);
  const tp93 = page.locator(".row").filter({ hasText: "TP 93" });
  const codeBox = await tp93.locator("span").boundingBox();
  const modelBox = await tp93.locator("small").last().boundingBox();
  assert.equal(codeBox.x + codeBox.width, modelBox.x + modelBox.width);
  await page.getByRole("textbox", { name: "Search flights" }).fill("DUB");
  assert.equal(await page.locator(".row").count(), 2);
  await page.click("#close");
  if (process.env.GALLERY)
    for (const i of fleet.keys()) {
      await page.click("#fleet");
      await page.locator(".group").nth(i).click();
      assert.equal(await page.locator("h2").textContent(), fleet[i].aircraft);
      assert.equal(await page.locator(".row").count(), fleet[i].rows.length);
      await settled();
      await page.screenshot({
        path: "/tmp/jet" + i + ".jpg",
        clip: { x: 0, y: 78, width: 820, height: 465 },
      });
    }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/mobile.jpg" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await label.click({ timeout: 3000 });
  assert.equal(await page.locator("#scene").getAttribute("data-moving"), null);
  assert.ok(await page.locator(".row").count());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
