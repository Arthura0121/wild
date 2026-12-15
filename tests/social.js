import { chromium } from "playwright";
import { once } from "node:events";
import assert from "node:assert/strict";
import { serve } from "../server/index.js";
const server = serve(0);
await once(server.http, "listening");
const url = process.env.SITE || "http://127.0.0.1:5173/";
const address = "ws://127.0.0.1:" + server.http.address().port;
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--ignore-gpu-blocklist"],
  });
  const errors = [];
  async function page(link) {
    const p = await browser.newPage({ viewport: { width: 1000, height: 660 } });
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text());
    });
    await p.goto(link, { waitUntil: "networkidle" });
    return p;
  }
  const a = await page(url);
  await a.click("#multi");
  await a.fill("#address", address);
  await a.click("#join");
  await a.waitForSelector("#pause");
  await a.keyboard.press("Escape");
  const link = await a.inputValue("#invite");
  assert.ok(link.startsWith(url + "#room="));
  await a.click("#resume");
  const b = await page(link);
  await b.selectOption("#animal", "hound");
  await b.click("#join");
  await b.waitForSelector("#pause");
  for (const p of [a, b])
    await p.waitForFunction(() =>
      document.querySelector("#objective").innerText.includes("2/8"),
    );
  await b.keyboard.down("d");
  await b.waitForTimeout(500);
  await b.keyboard.up("d");
  const states = Array.from(server.rooms.values())[0].states;
  assert.ok([...states.values()].some((s) => s.kind === "hound" && s.x > 0.2));
  console.log(
    "Shared link joined by second player. Both clients report 2/8. Hound moved.",
  );
  if (process.env.SHOTS)
    await a.screenshot({ path: process.env.SHOTS + "/friends.jpg" });
  await b.close();
  await a.waitForFunction(() =>
    document.querySelector("#objective").innerText.includes("1/8"),
  );
  await a.keyboard.press("Escape");
  await a.click("#exit");
  assert.deepEqual(errors, []);
  console.log("Disconnect handled. No browser exceptions.");
} finally {
  await browser?.close();
  server.close();
}
