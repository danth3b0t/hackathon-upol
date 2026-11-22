import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
await p.goto("http://127.0.0.1:5191/?tab=podklady");
await p.waitForTimeout(3000);
console.log(await p.getByTestId("geh-validation").innerText());
await b.close();
