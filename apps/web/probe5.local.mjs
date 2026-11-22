import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
const big = () => p.addStyleTag({ content: "html{font-size:200% !important}" });
for (const [u, f] of [
  ["/?mode=doprava", "/tmp/z1.png"],
  ["/?mode=planovane", "/tmp/z2.png"],
  ["/?seg=%5B%221354184851%230%22%5D&step=1", "/tmp/z3.png"],
]) {
  await p.goto("http://127.0.0.1:5191" + u);
  await p.waitForTimeout(3000);
  await big();
  await p.waitForTimeout(500);
  await p.screenshot({ path: f });
}
await b.close();
