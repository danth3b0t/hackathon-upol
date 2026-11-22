import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
p.on("response", async (res) => {
  if (res.status() >= 400) {
    const q = res.request();
    const body = q.postData() || "";
    console.log(
      res.status(),
      q.method(),
      res.url(),
      (await res.text()).slice(0, 600),
      "| req",
      body.length,
      body.slice(0, 200),
    );
  }
});
await p.goto("http://127.0.0.1:5191/?seg=%5B%221354186687%22%5D&step=2");
await p.waitForTimeout(3000);
await p.getByTestId("login-button").click();
await p.waitForTimeout(500);
await p.getByText("Jana Dvořáková").click();
await p.waitForTimeout(1500);
await p.getByLabel("Název práce").fill("Probe " + Date.now());
await p.getByRole("button", { name: "Spočítat dopad" }).click();
await p.waitForTimeout(8000);
console.log(p.url());
await p
  .getByRole("radio", { name: "Objížďky" })
  .click()
  .catch(() => {});
await p.waitForTimeout(5000);
await b.close();
