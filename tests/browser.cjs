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
    for (const width of [1440, 1024, 390]) {
      await p.setViewportSize({ width, height: 900 });
      for (const k of [
        "live",
        "cameras",
        "archive",
        "safety",
        "events",
        "report",
        "system",
        "profile",
      ]) {
        await nav(k);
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
