import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
await p.goto(process.env.URL);
await p.waitForTimeout(3000);
for (const s of (process.env.CLICK ?? "").split(";").filter(Boolean)) {
  await p.getByTestId(s).first().click();
  await p.waitForTimeout(800);
}
console.log((await p.getByTestId("section-group").allInnerTexts()).join("\n=====\n"));
await b.close();
