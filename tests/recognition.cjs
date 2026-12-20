const assert = require("node:assert/strict");
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage();
    const errors = [];
    if (process.env.PPE_TEST_MOCK === "1") {
      console.log("Simulated model responses. No inference.");
      const model = "browser-test";
      let n = 0;
      await p.route("**/api/status", (route) => route.fulfill({ json: { model } }));
      await p.route("**/api/analyze", async (route) => {
        const request = route.request();
        assert.equal(request.method(), "POST");
        assert.equal(request.headers()["content-type"], "image/jpeg");
        const empty = n++ % 5 === 0;
        await route.fulfill({
          json: {
            model,
            mask: empty ? "no_person" : "lowered",
            hairnet: empty ? "no_person" : "covered",
          },
        });
      });
    }
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", async (r) => {
      if (r.url().endsWith("/api/analyze")) console.log(await r.text());
    });
    await p.goto("http://127.0.0.1:8790/#archive");
    await p.setInputFiles("#picker", "site/sample.mp4");
    const click = (k) => p.click('[data-do="' + k + '"]');
    const read = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem("ppe-review.v1")));
    if (process.env.PPE_TEST_MOCK === "1") {
      await p.route("**/api/status",route=>route.fulfill({status:503,json:{error:"Модель недоступна"}}),{times:1});
      await click("startPpe");
      await p.waitForSelector("#analysis [role=alert]");
      assert.match(await p.textContent("#analysis"), /Модель недоступна/);
      assert.equal((await read())?.marks?.length || 0,0);
      assert.ok(!Object.keys((await read())?.scans || {}).length);
    }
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
    await p.click(".marker");
    await p.waitForSelector("#markDetails #comment");
    await p.waitForFunction(
      () => document.querySelector("#recording")?.currentTime === 1,
    );
    await click("open:" + event.id);
    await p.waitForFunction(
      () => document.querySelector("#recording")?.currentTime === 1,
    );
    await click("resolve:0");
    await p.goto("http://127.0.0.1:8790/#archive");
    if (process.env.PPE_TEST_MOCK === "1") {
      // Hold the second scan open until the operator cancels it.
      await p.route("**/api/analyze", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 600));
        await route.fulfill({json: {model:"browser-test",mask:"covered",hairnet:"covered"}});
      });
    }
    await click("startPpe");
    await p.waitForSelector("#analysis progress");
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
