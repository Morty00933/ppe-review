const assert = require("node:assert/strict");
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", async (r) => {
      if (r.url().endsWith("/api/analyze")) console.log(await r.text());
    });
    await p.goto("http://127.0.0.1:8790/#archive");
    await p.setInputFiles("#picker", "site/sample.mp4");
    const click = (k) => p.click('[data-do="' + k + '"]');
    const read = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem("ppe-review.v1")));
    await p.selectOption("#stride", "1");
    await click("startPpe");
    await p.waitForSelector("#analysis [role=alert], #stride", {
      timeout: 300000,
    });
    console.log(await p.textContent("#analysis"));
    const result = await read();
    const stats = Object.values(result.scans)[0];
    assert.equal(stats.total, 5);
    assert.equal(stats.empty, 1);
    assert.equal(result.marks.length, 1);
    const event = result.marks[0];
    assert.equal(event.kind, "Маска");
    assert.equal(event.at, 1);
    assert.equal(event.end, 4);
    await click("open:" + event.id);
    await p.waitForFunction(
      () => document.querySelector("#recording")?.currentTime === 1,
    );
    await click("resolve:0");
    await p.goto("http://127.0.0.1:8790/#archive");
    await click("startPpe");
    await click("stopPpe");
    await p.waitForSelector("#analysis [role=alert]");
    assert.deepEqual(
      (await read()).marks,
      result.marks.map((m) => ({ ...m, comment: "" })),
    );
    assert.deepEqual(errors, []);
    console.log("Review, seek, cancel OK");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
