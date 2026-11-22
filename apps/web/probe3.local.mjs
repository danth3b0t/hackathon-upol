import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
await p.goto("http://127.0.0.1:5191/?seg=%5B%221354186687%22%5D&step=2");
await p.waitForTimeout(3000);
await p.getByTestId("login-button").click();
await p.waitForTimeout(500);
await p.getByText("Jana Dvořáková").click();
await p.waitForTimeout(1500);
await p.goto(
  "http://127.0.0.1:5191/?seg=%5B%221354186687%22%5D&step=3&closure=%229%22&view=zmena&date=2027-05-03",
);
await p.waitForTimeout(4000);
await p.screenshot({ path: "/tmp/w3.png" });
await p.goto("http://127.0.0.1:5191/");
await p.waitForTimeout(3000);
await p.screenshot({ path: "/tmp/w1.png" });
await b.close();
