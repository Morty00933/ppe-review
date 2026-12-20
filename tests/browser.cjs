const assert = require("node:assert/strict");
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1500, height: 940 } });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    const url = "http://127.0.0.1:8790/";
    const click = (k) =>
      p
        .locator('[data-do="' + k + '"]')
        .first()
        .click();
    const nav = async (k) => {
      await p.goto(url + "#" + k);
      await p.waitForSelector('a.on[href="#' + k + '"]', { state: "attached" });
    };
    await p.goto(url);
    await p.waitForSelector(".workspace");
    if (process.env.UPDATE_PREVIEW === "1")
      await p.screenshot({ path: "preview.png", fullPage: true });
    assert.equal(await p.locator("video").count(), 0);
    await nav("cameras");
    await p.waitForSelector(".camera");
    assert.equal(await p.locator(".camera video").count(), 0);
    await click("preview:0");
    await p.waitForFunction(() => document.querySelector("#camera0")?.videoWidth, null, {timeout: 10000});
    await p.evaluate(() => { window.track = document.querySelector("#camera0").srcObject.getVideoTracks()[0]; });
    await nav("safety");
    assert.equal(await p.evaluate(() => window.track.readyState), "ended");
    await p.waitForSelector("#lens");
    const detail = () => p.locator("#detailCrop").evaluate(c => c.toDataURL().slice(-3000));
    const baseCrop = await detail();
    await p.locator("#cropTarget").press("ArrowRight");
    assert.notEqual(await detail(), baseCrop);
    await p.fill("#comment", "Черновик");
    await click("open:1");
    assert.equal(await p.inputValue("#comment"), "");
    await click("open:0");
    assert.equal(await p.inputValue("#comment"), "Черновик");
    await nav("archive");
    const theme = () => p.getAttribute("body", "data-theme");
    assert.equal(await theme(), "dark");
    await click("sample");
    await p.waitForSelector("#scrub");
    await p.waitForFunction(() => document.querySelector("#recording").readyState >= 2);
    await p.evaluate(() => {
      const slider = document.querySelector("#scrub");
      slider.value = 2;
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await p.waitForFunction(() => document.querySelector("#recording").currentTime === 2);
    await click("theme");
    assert.equal(await theme(), "light");
    assert.equal(await p.locator("#recording").evaluate(v => v.currentTime), 2);
    await click("mark");
    await p.click("dialog .primary");
    await p.click(".marker");
    await p.fill("#comment", "Проверка отметки");
    await click("resolve:1");
    await nav("events");
    assert.match(await p.textContent("#view"), /Проверка отметки/);
    await nav("compare");
    await p.click("#episodes summary");
    assert.equal(await p.locator("#episodes table").first().locator("tbody tr").count(),7);
    assert.equal(await p.locator("#episodes table").last().locator("tbody tr").count(),4);
    await p.setInputFiles("#compare-file", {name:"bad.json",mimeType:"application/json",buffer:Buffer.from("{")});
    await p.waitForFunction(()=>document.querySelector("#compare-status").textContent.includes("формат"));
    assert.ok(await p.isHidden("#cases"));
    assert.equal(await p.locator("#quality-summary tr").count(),0);
    await p.click("#reset-example");
    await p.waitForSelector("#cases");
    await nav("profile");
    await p.reload();
    assert.equal(await p.inputValue("#appearance"), "light");
    await p.selectOption("#appearance", "auto");
    await nav("archive");
    assert.equal(await theme(), "dark");
    await nav("report");
    assert.equal(await theme(), "light");
    console.log("Camera preview, lens, drafts, filmstrip, decision and theme OK");
    await p.evaluate(() => localStorage.removeItem("ppe-review.v1"));
    await p.goto(url);
    await p.reload();
    await p.waitForSelector(".workspace");
    await click("connect");
    await p.waitForFunction(
      () => document.querySelector("#feed")?.videoWidth > 0,
    );
    await p.evaluate(() => {
      window.track = document
        .querySelector("#feed")
        .srcObject.getVideoTracks()[0];
    });
    await click("mark");
    await p.fill("#reason", "проверка");
    await p.click("dialog .primary");
    await nav("safety");
    assert.equal(await p.evaluate(() => window.track.readyState), "ended");
    await p.fill("#comment", "<тест>");
    await click("resolve:0");
    await nav("events");
    await p.reload();
    assert.match(await p.textContent("#view"), /<тест>/);
    await p.selectOption("#filter", "Подтверждено");
    assert.equal(
      (await p.locator("#view .scroll:first-child tbody tr").count()) ||
        (await p.locator("#view tbody").first().locator("tr").count()),
      1,
    );
    const download = p.waitForEvent("download");
    await click("csv");
    assert.equal((await download).suggestedFilename(), "review.csv");
    await nav("live");
    await p.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("denied", "NotAllowedError");
      };
    });
    await click("connect");
    await p.waitForSelector(".error");
    assert.match(await p.textContent(".error"), /запрещён/);
    console.log("Camera, disconnect, review, CSV and denial OK");
    await nav("archive");
    const bytes = await p.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 180;
      const c = canvas.getContext("2d"),
        stream = canvas.captureStream(12),
        chunks = [],
        rec = new MediaRecorder(stream, { mimeType: "video/webm" });
      rec.ondataavailable = (e) => chunks.push(e.data);
      const done = new Promise((r) => (rec.onstop = r));
      rec.start();
      for (let j = 0; j < 20; j++) {
        c.fillStyle = j % 2 ? "#125678" : "#edebad";
        c.fillRect(0, 0, 320, 180);
        await new Promise((r) => setTimeout(r, 85));
      }
      rec.stop();
      await done;
      stream.getTracks().forEach((t) => t.stop());
      return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
    });
    await p.setInputFiles("#picker", {
      name: "demo.webm",
      mimeType: "video/webm",
      buffer: Buffer.from(bytes),
    });
    await p.waitForFunction(
      () => document.querySelector("#recording")?.readyState >= 2,
    );
    await p.evaluate(
      () => (document.querySelector("#recording").currentTime = 1.1),
    );
    await p.selectOption("#speed", "1.5");
    await click("mark");
    await p.selectOption("#type", "Перчатки");
    await p.click("dialog .primary");
    await p.locator(".queueItem").first().click();
    await p.waitForFunction(
      () => document.querySelector("#recording")?.currentTime >= 1,
    );
    assert.match(await p.textContent("#review"), /Перчатки/);
    await nav("archive");
    await click("release");
    await p.waitForSelector("#drop");
    console.log("Video, marking, seek and release OK");
    await nav("profile");
    await click("quiet:1");
    await p.reload();
    assert.equal(await p.locator(".nav svg").count(), 0);
    await click("quiet:0");
    for (const width of [1440, 1161, 1024, 801, 540, 390, 320]) {
      await p.setViewportSize({ width, height: 900 });
      for (const k of [
        "live",
        "cameras",
        "archive",
        "safety",
        "events",
        "report",
          "compare",
        "system",
        "profile",
      ]) {
        await nav(k);
        if (k === "safety" && width === 390) {
          for (const id of [0,1,2]) {
            const action = p.locator('[data-do="resolve:'+id+'"]');
            assert.ok(await action.isVisible());
            assert.ok((await action.boundingBox()).height >= 44);
          }
          await p.fill("#query","no-matches-2026");
          await p.waitForSelector("#review a[href='#archive']");
          assert.equal(await p.locator('[data-do=next]').count(),0);
          await click("clear");
        }
        if (
          await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          )
        )
          throw Error("overflow " + width + " " + k);
      }
      console.log(width, "OK");
    }
    await p.evaluate(() =>
      localStorage.setItem(
        "ppe-review.v1",
        JSON.stringify({
          quiet: false,
          log: [["09:11", "Маска", "Подтверждено", "старое"]],
          decisions: { 0: "Подтверждено" },
        }),
      ),
    );
    await p.reload();
    await nav("events");
    assert.match(await p.textContent("#view"), /старое/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
