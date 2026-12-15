import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const site = process.env.SITE || "https://arthura0121.github.io/wild/";
const html = await readFile("dist/index.html", "utf8");
const build = html.match(/assets\/index-[\w-]+\.js/)[0];
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--ignore-gpu-blocklist"],
});
try {
  const errors = [];
  const observe = (page) => {
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()]);
    });
    page.on("requestfailed", (r) => {
      if (r.failure()?.errorText !== "net::ERR_ABORTED") errors.push(r.url());
    });
  };
  const p = await browser.newPage({ viewport: { width: 1360, height: 800 } });
  observe(p);
  await p.goto(site, { waitUntil: "networkidle" });
  assert.ok(
    (await p.content()).includes(build),
    "Public build hash does not match local test",
  );
  console.log(
    "Fonts",
    await p.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].map((f) => [f.family, f.weight, f.status]);
    }),
  );
  console.log("Production matches release:", build);
  await p.click("#play");
  await p.click("#start");
  await p.waitForSelector("#pause");
  await p.waitForTimeout(2500);
  const webgl = await p.evaluate(() => {
    const gl = document.querySelector("#game").getContext("webgl2");
    return [
      gl.drawingBufferWidth,
      gl.drawingBufferHeight,
      gl.getParameter(gl.VERSION),
    ];
  });
  console.log("WebGL", webgl);
  const sample = p.evaluate(async () => {
    const start = performance.now(),
      times = [];
    await new Promise((resolve) => {
      function next(t) {
        times.push(t);
        if (t - start < 10000) requestAnimationFrame(next);
        else resolve();
      }
      requestAnimationFrame(next);
    });
    const deltas = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b);
    return {
      elapsedMs: times.at(-1) - times[0],
      frames: times.length - 1,
      meanFPS: (
        ((times.length - 1) * 1000) /
        (times.at(-1) - times[0])
      ).toFixed(2),
      p95ms: deltas[Math.floor(deltas.length * 0.95)].toFixed(1),
    };
  });
  await p.keyboard.down("w");
  await p.waitForTimeout(1850);
  await p.keyboard.up("w");
  await p.keyboard.press("e");
  await p.keyboard.down("q");
  await p.waitForTimeout(850);
  await p.keyboard.up("q");
  await p.keyboard.down("j");
  await p.waitForTimeout(1250);
  await p.keyboard.up("j");
  await p.keyboard.down("w");
  await p.keyboard.down("Space");
  await p.waitForTimeout(2080);
  await p.keyboard.up("Space");
  await p.keyboard.up("w");
  console.log("10s sample", await sample);
  await p.keyboard.press("k");
  console.log(
    "World after route",
    await p.evaluate(() => {
      const w = JSON.parse(localStorage.getItem("wild.slots"))[0];
      return { caught: w.caught, x: w.p.x, y: w.p.y, z: w.p.z };
    }),
  );
  await p.close();
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  observe(mobile);
  await mobile.goto(site, { waitUntil: "networkidle" });
  await mobile.tap("#play");
  await mobile.tap("#start");
  await mobile.waitForSelector("#pad");
  await mobile.waitForTimeout(1800);
  if (process.env.SHOTS)
    await mobile.screenshot({
      path: process.env.SHOTS + "/mobile-game.jpg",
      quality: 87,
    });
  const box = await mobile.locator("#pad").boundingBox();
  const touch = await mobile.context().newCDPSession(mobile);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: box.x + box.width / 2, y: box.y + 9 }],
  });
  await mobile.waitForTimeout(1150);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await mobile.tap("#pause");
  await mobile.tap("#save");
  const z = await mobile.evaluate(
    () => JSON.parse(localStorage.getItem("wild.slots"))[0].p.z,
  );
  assert.ok(z < 2);
  await mobile.tap("#atlas");
  await mobile.tap("#poi3");
  await mobile.waitForFunction(() =>
    document.querySelector("#objective").textContent.includes("Palm gardens"),
  );
  console.log(
    "Mobile viewport, tap controls, movement, save and waypoint passed.",
    z,
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
