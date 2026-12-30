import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { SAMPLES } from "../web/assets/js/samples.js";
const server = spawn("python", [
  "-m",
  "http.server",
  "8511",
  "--bind",
  "127.0.0.1",
  "--directory",
  "dist",
]);
const url = "http://127.0.0.1:8511/";
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(40000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.url().startsWith("http") && !r.url().startsWith(url))
      errors.push(r.url());
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(url);
  await page.waitForSelector(".score");
  assert.match(await page.innerText(".score"), /Sensitive/);
  await click("Stability");
  assert.match(await page.innerText(".pane"), /99.96%/);
  await click("Language");
  await page.waitForSelector("mark");
  await click("Evidence");
  await page.fill(
    '[aria-label="Reference passage"]',
    "City council approves $98 million plan to replace aging water mains.",
  );
  await page.waitForSelector("blockquote");
  assert.match(
    await page.innerText("blockquote:first-of-type"),
    /Figures absent/,
  );
  await click("Compare");
  await click("Compare fictional samples");
  await page.waitForSelector("tbody tr:nth-child(3)");
  await click("Export");
  const file = page.waitForEvent("download");
  await click("JSON report");
  const report = JSON.parse(await readFile(await (await file).path(), "utf8"));
  assert.equal(report.length, 3);
  assert.ok(!JSON.stringify(report).includes("Harbor City"));
  await page.fill("#article", "news ".repeat(100));
  assert.equal(await page.locator(".score").count(), 0);
  await click("Analyze");
  await page.getByText("Estimate withheld").waitFor();
  await click("Clear");
  assert.equal(await page.inputValue("#article"), "");
  for (const ext of ["txt", "md", "json", "csv"]) {
    console.log(ext);
    const s =
      ext === "csv"
        ? 'text\n"' + SAMPLES.wire.replaceAll('"', '""') + '"'
        : ext === "json"
          ? JSON.stringify([SAMPLES.wire])
          : SAMPLES.wire;
    await page.setInputFiles("input[type=file]", {
      name: "file." + ext,
      mimeType: "text/plain",
      buffer: Buffer.from(s),
    });
    await page.waitForSelector(".score");
    await click("Clear");
  }
  if (process.env.DOCS) {
    for (const ext of ["docx", "pdf"]) {
      console.log(ext);
      await page.setInputFiles(
        "input[type=file]",
        process.env.DOCS + "/demo." + ext,
      );
      await page.waitForFunction(() =>
        document.querySelector("#article").value.includes("Recent graduate"),
      );
      await click("Clear");
    }
  }
  await click("Wire report");
  await page.waitForSelector(".score");
  await click("Dark mode");
  for (const width of [360, 390, 768, 1024, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of ["Methods", "Model lab", "Review"]) {
      await click(name);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflows at " + width,
      );
    }
  }
  await click("Clear");
  assert.equal(await page.locator("mark").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Browser workspace passed");
} finally {
  await browser?.close();
  server.kill();
}
