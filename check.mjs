import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { themeProgress, themeDuration } from "./lighting.js";
import { lane, traffic } from "./traffic.js";
import { buildFleet, layout } from "./fleet.js";
import { aircraftSpecs } from "./aircraft-specs.js";
assert.equal(themeDuration, 150);
assert.deepEqual([0, 30, 75, 120, 150].map(themeProgress), [0, .2, .5, .8, 1]);
assert.deepEqual([150, 120, 75, 30, 0].map(themeProgress), [1, .8, .5, .2, 0]);
const flights = JSON.parse(readFileSync("flights.json"));
const fleet = buildFleet(flights);
assert.equal(fleet.length, 20);
assert.equal(new Set(fleet.flatMap((g) => g.rows)).size, 78);
assert.equal(flights.length, 79);
assert.ok(flights.every((f) => f.date <= "2026-12-28"));
assert.equal(fleet.find((g) => g.aircraft.includes("CRJ")).rows.length, 6);
for (const group of fleet) {
  assert.ok(aircraftSpecs.has(group.aircraft), `Missing specifications for ${group.aircraft}`);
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
const simulation = traffic(layout(fleet));
const { cars } = simulation;
assert.equal(cars.filter(c => c.state === "parked").length, 6);
const roads = new Set(cars.map(c => c.road));
assert.equal(roads.size, 4);
for (const road of roads) {
  const starts = road.cars.filter(c => c.state === "road").map(c => c.x).sort((a, b) => a - b);
  assert.equal(starts.length, 3);
  assert.ok(starts[1] - starts[0] >= 24 && starts[2] - starts[1] >= 24);
}
const transitions = new Set();
for (let tick = 0; tick < 1800; tick++) {
  const previous = cars.map(c => ({ state: c.state, x: c.x }));
  simulation.update(0.1);
  const reserved = new Set();
  for (const [i, car] of cars.entries()) {
    assert.ok(Number.isFinite(car.x + car.z + car.angle));
    if (car.route) {
      assert.ok(car.route.busy && !reserved.has(car.route));
      reserved.add(car.route);
    }
    if (car.state === "road")
      assert.ok(Math.abs(car.z - car.road.z - lane * car.direction) < 1e-6);
    if (car.state === "parked") assert.equal(car.speed, 0);
    if (Math.abs(previous[i].x - car.x) > 300) transitions.add("respawn");
    if (previous[i].state !== car.state)
      transitions.add(previous[i].state + "-" + car.state);
  }
}
assert.deepEqual(transitions, new Set([
  "road-enter", "enter-parked", "parked-exit", "exit-road", "respawn",
]));

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 760 },
  });
  const close = page.getByRole("button", { name: "Close", exact: true });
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
  const tags = page.getByRole("switch", { name: "Aircraft labels" });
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
  await close.click();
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
  assert.deepEqual(await page.locator(".aircraft-specs dd").allTextContents(), [
    "39.5 m", "160–180", "5,190 km", "1998",
  ]);
  assert.equal(await page.locator(".row").count(), 17);
  await close.click();
  await page.click("#fleet");
  await page.locator(".group").first().click();
  assert.equal(await page.locator(".rows .row").count(), 17);
  await page.locator(".row").first().click();
  await page.click("[data-return]");
  assert.equal(await page.locator(".row").count(), 17);
  await close.click();
  await page.getByRole("button", { name: "Flights", exact: true }).click();
  assert.equal(await page.locator(".row").count(), flights.length);
  const tp93 = page.locator(".row").filter({ hasText: "TP 93" });
  const codeBox = await tp93.locator("span").boundingBox();
  const modelBox = await tp93.locator("small").last().boundingBox();
  assert.equal(codeBox.x + codeBox.width, modelBox.x + modelBox.width);
  await page.getByRole("textbox", { name: "Search flights" }).fill("DUB");
  assert.equal(await page.locator(".row").count(), 2);
  await close.click();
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
  const sheet = page.locator("#panel section:not([inert])");
  const box = await sheet.boundingBox();
  assert.ok(box.height <= 844 * 0.65 + 1);
  assert.equal(box.y + box.height, 844);
  await page.keyboard.press("Escape");
  await page.mouse.click(10, 80);
  assert.ok(await sheet.isVisible());

  const session = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    document.querySelector("#scene").addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") window.touchMoved = true;
    });
  });
  for (const [type, x] of [["touchStart", 30], ["touchMove", 110], ["touchEnd", null]]) {
    await session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x ? [{ x, y: 80 }] : [],
    });
  }
  await page.waitForFunction(() => window.touchMoved);
  await session.detach();
  assert.ok(await sheet.isVisible());
  await close.click();

  await page.click("#fleet");
  await page.click("#fleet");
  assert.ok(Math.abs((await sheet.boundingBox()).height - 844 * 0.65) < 1);
  await sheet.locator(".group").first().click();
  assert.deepEqual(await sheet.locator(".aircraft-specs dt").allTextContents(), [
    "Length", "Typical seats", "Advertised range", "Entry into service",
  ]);
  await page.waitForFunction(() => {
    const marker = document.querySelector(".label:not([hidden])");
    if (!marker) return false;
    const top = document.querySelector("header").getBoundingClientRect().bottom;
    const bottom = document.querySelector("#panel").getBoundingClientRect().top - 10;
    return Math.abs(marker.offsetTop - (top + bottom) / 2) < 3;
  }, null, { timeout: 3000 });
  await sheet.locator(".row").first().click();
  assert.equal(await page.locator("#panel section[inert]").count(), 2);
  assert.equal(await page.locator("#panel section > .sheet-close").count(), 3);
  assert.equal(await close.count(), 1);
  const closeBox = await close.boundingBox();
  await sheet.locator(".sheet-content").evaluate((el) => (el.scrollTop = el.scrollHeight));
  assert.deepEqual(await close.boundingBox(), closeBox);
  assert.ok(await sheet.locator(".route-map").isVisible());
  await close.click();
  assert.equal(await sheet.locator(".row").count(), 17);
  await close.click();
  assert.equal(await sheet.locator(".group").count(), fleet.length);
  await close.click();
  await page.click("#list");
  await sheet.locator("input").fill("DUB");
  await sheet.locator(".row").first().click();
  await close.click();
  assert.equal(await sheet.locator("input").inputValue(), "DUB");
  assert.equal(await sheet.locator(".row").count(), 2);
  await close.click();
  assert.ok(await page.locator("#panel").isHidden());
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.waitForSelector("html.dark");
  await settings.click();
  const theme = page.getByRole("switch", { name: "Dark mode" });
  assert.ok(await theme.isChecked());
  await theme.click();
  await page.waitForSelector("html:not(.dark)");
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  assert.equal(await theme.isChecked(), false);
  await page.reload();
  await page.waitForSelector("html.dark .label", { state: "attached" });
  await settings.click();
  assert.ok(await theme.isChecked());
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForSelector("html:not(.dark)");
  await theme.click();
  await page.waitForSelector("html.dark");
  await page.screenshot({ path: "/tmp/hangar-night.jpg" });
  assert.equal(await page.locator("html.theme-changing").count(), 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await theme.click();
  await page.waitForSelector("html.theme-changing:not(.dark)");
  await page.waitForSelector("html:not(.theme-changing):not(.dark)");
  await theme.click();
  await page.waitForSelector("html.theme-changing.dark");
  await page.waitForSelector("html.dark:not(.theme-changing)");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
