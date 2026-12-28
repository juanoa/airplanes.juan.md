import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lane, traffic } from "./traffic.js";
import { buildFleet, layout } from "./fleet.js";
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
