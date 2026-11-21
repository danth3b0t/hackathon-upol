import { readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, test } from "./fixtures.ts";

// Ported from closure-simulator/e2e/perf.spec.ts with the prototype's budgets (slow phone, fresh profile).
// FIXME until packages/map lands: it needs a hit-testable "roads" layer on the map exposed as #map.__map,
// a street search input and the hour slider (#sim-hour, data-testid="hour"). Adjust selectors to the real UI then.
const BUDGET = { searchReadyMs: 2500, pickReadyMs: 3500, hourSwitchMs: 80, mainJsGzipKb: 420 };
const MAP_READY = process.env.E2E_PERF === "1";

// Minimal slice of the MapLibre API used here (keeps maplibre-gl out of the e2e type graph).
type MlMap = {
  getLayer(id: string): unknown;
  queryRenderedFeatures(o: { layers: string[] }): unknown[];
  getFeatureState(f: { source: string; id: string }): { flow?: number };
  once(type: "render", cb: () => void): void;
};
type Base = { edges: string[]; flow: number[][] };

const base = JSON.parse(
  readFileSync(new URL("../public/data/traffic/base.json", import.meta.url), "utf8"),
) as Base;
const hours = [8, 9, 10, 11, 12];
// The busiest edge at 07:00 whose flow differs in every switched hour: the map must show the new hour.
const sample = base.edges
  .map((id, i) => ({ id, flow: base.flow[i]! }))
  .filter((e) => hours.every((h) => e.flow[h] !== e.flow[h - 1]))
  .sort((a, b) => b.flow[7]! - a.flow[7]!)[0]!;

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
});

test("planner meets its load and hour-switch budgets on a throttled phone", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "CDP throttling runs once, in the phone project");
  test.fixme(!MAP_READY, "map not integrated yet; run with E2E_PERF=1 once packages/map lands");
  test.setTimeout(120_000);
  const cdp = await page.context().newCDPSession(page);
  // Fresh profile: 10 Mbit/s down, 90 ms latency, 4x slower CPU.
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 90,
    downloadThroughput: 10e6 / 8,
    uploadThroughput: 5e6 / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

  await page.goto("/");
  const searchReady = (await (
    await page.waitForFunction(
      () => !!document.querySelector("input[type=search]") && performance.now(),
      null,
      { polling: "raf", timeout: 60_000 },
    )
  ).jsonValue()) as number;
  const pickReady = (await (
    await page.waitForFunction(
      () => {
        const map = (document.querySelector("#map") as (HTMLElement & { __map?: MlMap }) | null)
          ?.__map;
        return (
          !!map?.getLayer("roads-hit") &&
          map.queryRenderedFeatures({ layers: ["roads-hit"] }).length > 0 &&
          performance.now()
        );
      },
      null,
      { polling: "raf", timeout: 60_000 },
    )
  ).jsonValue()) as number;

  const switches: number[] = [];
  const slider = page.getByRole("slider");
  await slider.focus();
  for (const h of hours) {
    const measured = page.evaluate(
      ({ edge, flow }) =>
        new Promise<number>((resolve) => {
          const map = (document.querySelector("#map") as HTMLElement & { __map: MlMap }).__map;
          const input = document.querySelector("#sim-hour")!;
          input.addEventListener(
            "keydown",
            () => {
              const t0 = performance.now();
              // From the key press until the map has drawn a frame with the new hour's state.
              const poll = () =>
                map.getFeatureState({ source: "roads", id: edge }).flow === flow
                  ? map.once("render", () => resolve(performance.now() - t0))
                  : requestAnimationFrame(poll);
              requestAnimationFrame(poll);
            },
            { once: true, capture: true },
          );
        }),
      { edge: sample.id, flow: sample.flow[h]! },
    );
    await slider.press("ArrowRight");
    switches.push(await measured);
  }
  await expect(page.getByTestId("hour")).toHaveText("12:00–13:00");

  const html = readFileSync("dist/index.html", "utf8");
  const main = "dist" + html.match(/<script type="module" crossorigin src="([^"]+)"/)![1];
  const sorted = [...switches].sort((a, b) => a - b);
  const metrics = {
    searchReadyMs: Math.round(searchReady),
    pickReadyMs: Math.round(pickReady),
    hourSwitchMs: Math.round(sorted[Math.floor(sorted.length / 2)]!),
    hourSwitchMaxMs: Math.round(sorted.at(-1)!),
    mainJsKb: Math.round(statSync(main).size / 1024),
    mainJsGzipKb: Math.round(gzipSync(readFileSync(main)).length / 1024),
  };
  console.log("perf", JSON.stringify(metrics));
  await testInfo.attach("metrics", {
    body: JSON.stringify(metrics, null, 2),
    contentType: "application/json",
  });
  expect.soft(metrics.searchReadyMs).toBeLessThan(BUDGET.searchReadyMs);
  expect.soft(metrics.pickReadyMs).toBeLessThan(BUDGET.pickReadyMs);
  expect.soft(metrics.hourSwitchMs).toBeLessThan(BUDGET.hourSwitchMs);
  expect.soft(metrics.mainJsGzipKb).toBeLessThan(BUDGET.mainJsGzipKb);
});
