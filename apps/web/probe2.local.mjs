import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
await p.goto("http://127.0.0.1:5191/");
await p.waitForTimeout(3000);
await p.getByRole("slider").first().focus();
const desc = () =>
  p.evaluate(() => {
    const e = document.activeElement;
    return (
      e.tagName +
      "|" +
      (e.getAttribute("aria-label") || "") +
      "|" +
      (e.getAttribute("role") || "") +
      "|" +
      (e.textContent || "").slice(0, 30)
    );
  });
console.log("start", await desc());
for (let i = 0; i < 3; i++) {
  await p.keyboard.press("Shift+Tab");
  console.log("back", await desc());
}
await p.getByRole("slider").first().focus();
for (let i = 0; i < 2; i++) {
  await p.keyboard.press("Tab");
  console.log("fwd", await desc());
}
// calendar
await p.locator("[data-testid=date-trigger], button:has-text('2027')").first().click();
await p.waitForTimeout(500);
console.log("cal", await desc());
await b.close();
