import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 855 },
  });
  const errors = [];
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
  const click = (id) => page.click("#" + id),
    key = (k) => page.keyboard.press(k);
  const hold = async (keys, duration) => {
    for (const k of keys) await page.keyboard.down(k);
    await page.waitForTimeout(duration);
    for (const k of keys) await page.keyboard.up(k);
  };
  const saved = async () => {
    await key("k");
    await page.waitForTimeout(150);
    return page.evaluate(
      () => JSON.parse(localStorage.getItem("wild.slots"))[0],
    );
  };
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/" + name + ".jpg",
        quality: 93,
      });
  };
  const enter = async () => {
    await click("start");
    await page.waitForSelector("#pause");
    await page.waitForTimeout(1250);
  };
  const exit = async () => {
    await key("Escape");
    await click("exit");
  };
  await page.goto(process.env.SITE || "http://127.0.0.1:5173/", {
    waitUntil: "networkidle",
  });
  await click("play");
  await page.getByRole("button", { name: "Survival", exact: true }).click();
  await page.selectOption("#place", "Riverbank");
  await enter();
  await key("e");
  await page.waitForTimeout(180);
  let data = await saved();
  console.log("Survival drink count", data.drinks);
  assert.ok(data.drinks > 0);
  await hold(["Space"], 190);
  data = await saved();
  assert.ok(data.p.y > 1.1);
  await key("Escape");
  const dl = page.waitForEvent("download");
  await click("export");
  const file = await dl;
  await click("exit");
  await click("load");
  await page.setInputFiles("#file", await file.path());
  await page.waitForSelector("#go1");
  await click("back");
  console.log("Save export and reimport succeeded.");
  await click("play");
  await page.getByRole("button", { name: "Scenarios" }).click();
  await page.selectOption("#animal", "falcon");
  await enter();
  await hold(["w", "Space"], 2700);
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.move(820, 445, { steps: 8 });
  await page.mouse.up();
  await key("h");
  await page.waitForTimeout(350);
  await shot("flight");
  await key("h");
  data = await saved();
  console.log("Flight altitude", data.p.y, "scenario targets", data.progress);
  assert.ok(data.p.y > 10 && data.progress >= 1);
  await exit();
  await click("play");
  await page.selectOption("#animal", "hound");
  await page.selectOption("#place", "Market");
  await page.selectOption("select#weather", "Rain");
  await enter();
  await key("Escape");
  await page.click("summary");
  await page.selectOption("#weatherEdit", "Haze");
  await page.selectOption("#hourEdit", "17.2");
  await click("resume");
  await page.waitForTimeout(800);
  await shot("hound");
  data = await saved();
  assert.equal(data.weather, "Haze");
  await exit();
  await click("play");
  await enter();
  await page.mouse.move(340, 340);
  await page.mouse.down();
  await page.mouse.move(833, 314, { steps: 16 });
  await page.mouse.up();
  await page.mouse.wheel(0, -206);
  await key("h");
  await page.waitForTimeout(850);
  await shot("portrait");
  assert.deepEqual(errors, []);
  console.log(
    "Validated all three species, scenarios, survival, save import and weather controls.",
  );
} finally {
  await browser.close();
}
