// Screenshots of the harness for visual checks: node harness/shoot.mjs [outDir]
import { chromium } from "@playwright/test";
const out = process.argv[2] ?? "/tmp/mapagent-shots";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const logs = [];
page.on("console", (m) => logs.push(m.type() + " " + m.text()));
page.on("pageerror", (e) => logs.push("pageerror " + e.message));
await page.goto("http://127.0.0.1:5182/");
await page.waitForSelector("#map[data-idle=true]", { timeout: 60000 });
await page.screenshot({ path: out + "/city.png" });
await page.evaluate(() => {
  const map = document.querySelector("#map").__map;
  map.jumpTo({ center: [17.2585, 49.5935], zoom: 16 });
}, null);
await page.waitForFunction(
  () => new Promise((r) => document.querySelector("#map").__map.once("idle", () => r(true))),
);
// A two-way named street in the centre: hover and click its middle.
const at = await page.evaluate(() => {
  const map = document.querySelector("#map").__map;
  const f = map
    .queryRenderedFeatures({ layers: ["traffic-hit"] })
    .find(
      (f) =>
        f.properties.twoWay &&
        f.properties.name &&
        f.geometry.type === "LineString" &&
        f.geometry.coordinates.length > 1,
    );
  const c = f.geometry.coordinates,
    a = map.project(c[0]),
    b = map.project(c[1]);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
});
await page.mouse.move(at.x, at.y);
await page.waitForTimeout(200);
console.log(
  "hover card",
  await page
    .locator("[data-testid=segment-card]")
    .textContent()
    .catch(() => null),
);
await page.mouse.click(at.x, at.y);
await page.waitForTimeout(500);
await page.screenshot({ path: out + "/street.png" });
console.log(
  "card",
  await page
    .locator("[data-testid=segment-card]")
    .textContent()
    .catch(() => null),
);
console.log("readout", await page.locator("#map-readout").textContent());
console.log("attribution", await page.locator(".maplibregl-ctrl-attrib").textContent());
await page.locator("input[type=radio]").nth(1).check();
await page.waitForTimeout(400);
await page.screenshot({ path: out + "/change.png" });
console.log(
  "change card",
  await page
    .locator("[data-testid=segment-card]")
    .textContent()
    .catch(() => null),
);
console.log(logs.join("\n"));
await browser.close();
