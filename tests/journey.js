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
  await key("h");
  await exit();
  await click("play");
  await enter();
  const approach = async (direction, label) => {
    await page.keyboard.down(direction);
    await page.locator("#action").getByText(label).waitFor({ timeout: 10000 });
    await page.keyboard.up(direction);
    await page.waitForTimeout(230);
  };
  await approach("w", "Greet the kitten");
  await shot("kitten");
  await key("e");
  await approach("w", "Take fish for the kitten");
  await key("e");
  await page.waitForTimeout(180);
  data = await saved();
  assert.equal(data.kit.stage, 2);
  await exit();
  await click("load");
  await click("go0");
  await page.waitForSelector("#pause");
  await approach("s", "Share your catch");
  await key("e");
  await page.waitForTimeout(1700);
  await key("f");
  await hold(["w"], 1100);
  data = await saved();
  assert.equal(data.kit.stage, 3);
  assert.ok(data.callUntil > data.time);
  console.log("Rescued Miu, including mid-trip reload and hunt");
  await exit();
  await click("play");
  await page.selectOption("#animal", "falcon");
  await enter();
  await key("f");
  await page.waitForFunction(() =>
    document.getElementById("objective").textContent.includes("Gate 1/8"),
  );
  await page.waitForTimeout(430);
  await shot("course");
  await page.waitForFunction(() =>
    document.getElementById("objective").textContent.includes("Gate 2/8"),
  );
  data = await saved();
  assert.equal(data.race.gate, 1);
  assert.equal(data.race.active, true);
  console.log("Crossed first sun disc", data.race.elapsed);
  await exit();
  await click("play");
  await page.selectOption("#place", "Riverbank");
  await enter();
  await page.keyboard.down("d");
  await page.waitForFunction(
    () =>
      document.getElementById("conditions").textContent.includes("Swimming"),
    null,
    { timeout: 10000 },
  );
  await page.waitForTimeout(1200);
  await page.keyboard.up("d");
  data = await saved();
  assert.ok(data.p.swimming && !data.p.grounded);
  assert.ok(Math.abs(data.p.y + 0.252) < 0.05);
  await key("h");
  await page.mouse.move(928, 356);
  await page.mouse.down();
  await page.mouse.move(541, 359, { steps: 20 });
  await page.mouse.up();
  await page.waitForTimeout(220);
  await shot("swim");
  await key("h");
  await exit();
  await click("load");
  await click("go0");
  await page.waitForSelector("#pause");
  await page.waitForTimeout(900);
  const floated = await saved();
  assert.ok(floated.p.z < data.p.z && floated.p.swimming);
  // Reload aligns the camera with the animal, now facing the open river.
  await page.keyboard.down("s");
  await page.waitForFunction(
    () =>
      !document.getElementById("conditions").textContent.includes("Swimming"),
    null,
    { timeout: 10000 },
  );
  await page.keyboard.up("s");
  await page.waitForTimeout(160);
  const returned = await saved();
  assert.ok(returned.p.grounded);
  console.log("Swimming, submerged save, current and return to shore passed");
  assert.deepEqual(errors, []);
  console.log(
    "Validated all three species, scenarios, survival, save import and weather controls.",
  );
} finally {
  await browser.close();
}
