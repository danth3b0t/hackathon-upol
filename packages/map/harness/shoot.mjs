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
    .filter((f) => map.project(f.geometry.coordinates[0]).x < 1000)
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
// Detours and planned closure near Tylova / Švermova, then 3D buildings.
await page.locator("input[type=radio]").nth(0).check();
await page.evaluate(() =>
  document.querySelector("#map").__map.jumpTo({ center: [17.2468, 49.5925], zoom: 16 }),
);
await page.waitForTimeout(1500);
await page.screenshot({ path: out + "/detours.png" });
await page.locator("input[name=only]").check();
await page.evaluate(() => {
  const map = document.querySelector("#map").__map;
  const f = map.queryRenderedFeatures({ layers: ["detours-hit"] })[0];
  if (f) map.setFeatureState({ source: "detours", id: f.properties.key }, { hover: true });
  if (f) map.setFilter("detour-label", ["==", ["get", "key"], f.properties.key]);
});
await page.waitForTimeout(800);
await page.screenshot({ path: out + "/detours-only.png" });
await page.locator("input[name=only]").uncheck();
await page.locator("input[name=geh]").check();
await page.evaluate(() =>
  document.querySelector("#map").__map.jumpTo({ center: [17.26, 49.59], zoom: 13 }),
);
await page.waitForTimeout(1500);
await page.screenshot({ path: out + "/geh.png" });
await page.evaluate(() =>
  document.querySelector("#map").__map.jumpTo({ center: [17.23967, 49.588251], zoom: 16 }),
);
await page.waitForTimeout(1500);
await page.screenshot({ path: out + "/geh-z16.png" });
await page.locator("input[name=geh]").uncheck();
await page.locator("input[name=buildings]").check();
await page.getByRole("button", { name: "3D" }).click();
await page.evaluate(() =>
  document.querySelector("#map").__map.jumpTo({ center: [17.2585, 49.5935], zoom: 16 }),
);
await page.waitForTimeout(2000);
await page.screenshot({ path: out + "/3d.png" });
console.log(logs.filter((l) => !/GL Driver|vite|DevTools/.test(l)).join("\n"));
await browser.close();
