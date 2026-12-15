import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import assert from "node:assert/strict";
let server,
  url = process.env.SITE;
if (!url) {
  const mime = {
    css: "text/css",
    html: "text/html",
    js: "text/javascript",
    glb: "model/gltf-binary",
    webp: "image/webp",
    svg: "image/svg+xml",
    woff2: "font/woff2",
  };
  server = createServer(async (req, res) => {
    try {
      let file = new URL(req.url, "http://localhost").pathname;
      if (!file.startsWith("/wild/")) throw Error();
      file = file.slice(6) || "index.html";
      const data = await readFile("dist/" + file);
      res.writeHead(200, {
        "content-type":
          mime[file.split(".").pop()] || "application/octet-stream",
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  url = "http://127.0.0.1:" + server.address().port + "/wild/";
}
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.CI ? "chromium" : "chrome",
    headless: true,
    args: ["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1360, height: 800 },
    acceptDownloads: true,
  });
  const errors = [],
    assets = [];
  page.on("pageerror", (e) => {
    console.log(e);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      console.log(m.text());
      errors.push(m.text());
    }
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
    assets.push(new URL(r.url()).pathname);
  });
  page.on("websocket", (s) => errors.push("Unexpected socket " + s.url()));
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/" + name + ".jpg",
        quality: 91,
        timeout: 60000,
      });
  };
  const click = (id) => page.locator("#" + id).click({ timeout: 30000 });
  const key = (k) => page.keyboard.press(k);
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("wild.slots"))[0]);
  const playing = () =>
    page.locator("#hud").waitFor({ state: "visible", timeout: 60000 });
  await page.goto(url, { waitUntil: "networkidle" });
  console.log("Game URL", page.url());
  assert.ok(!assets.some((s) => s.endsWith(".glb")));
  await shot("menu");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("phone");
  await page.setViewportSize({ width: 1360, height: 800 });
  await click("settings");
  if (process.env.CI || process.env.GRAPHICS)
    await page.selectOption("#graphics", process.env.GRAPHICS ?? "Low");
  await page.check("#stats");
  await click("apply");
  await click("play");
  await shot("setup");
  await click("start");
  await playing();
  await page.waitForFunction(
    () =>
      document.getElementById("conditions").textContent.match(/[1-9]\d* FPS/),
    null,
    { timeout: 60000 },
  );
  await shot("roofs");
  await key("m");
  await page.waitForSelector("#poi2");
  await shot("map");
  await click("poi2");
  await page.waitForFunction(() =>
    document.getElementById("objective").textContent.includes("Temple of dawn"),
  );

  console.log("First sample", await page.locator("#conditions").innerText());
  await key("k");
  await page.locator("#note").getByText("World saved").waitFor();
  const first = await saved();
  await page.keyboard.down("w");
  await page.waitForTimeout(1550);
  await page.keyboard.up("w");
  await key("v");
  await key("h");
  await page.locator("#hud").waitFor({ state: "hidden" });
  await key("h");
  await key("v");
  await key("k");
  await page.waitForFunction(
    (z) => JSON.parse(localStorage.getItem("wild.slots"))[0].p.z < z - 0.02,
    first.p.z,
  );
  const after = await saved();
  console.log("Saved movement", first.p.z, after.p.z, "time", after.time);
  await shot("alley");
  await key("Escape");
  await click("exit");
  await page.reload({ waitUntil: "networkidle" });
  await click("load");
  await click("go0");
  await playing();
  await key("k");
  await page.locator("#note").getByText("World saved").waitFor();
  const loaded = await saved();
  assert.equal(loaded.id, after.id);
  assert.equal(loaded.track, 2);
  assert.ok(Math.abs(loaded.p.z - after.p.z) < 1.5);
  console.log("Restored", loaded.p.z);
  await page.waitForTimeout(2300);
  console.log("Second sample", await page.locator("#conditions").innerText());
  for (const file of [
    "cat.glb",
    "hound.glb",
    "rat.glb",
    "croc.glb",
    "nile.webp",
    "reeds.webp",
    "palm_bark-diff.webp",
    "sandy_gravel-diff.webp",
    "nile-surfaces.webp",
    "rough_plaster_03-diff.webp",
    "aerial_beach_01-nor_gl.webp",
  ])
    assert.ok(
      assets.some((x) => x.endsWith(file)),
      file,
    );
  assert.deepEqual(errors, []);
  console.log("Passed. Assets:", [
    ...new Set(assets.filter((s) => s.startsWith("/"))),
  ]);
} finally {
  await browser?.close();
  server?.close();
}
