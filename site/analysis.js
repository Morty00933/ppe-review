let job = null;
let interval = 3;

async function requestPpe(body, signal) {
  if (document.body.dataset.static) throw Error('Автораспознавание доступно при локальном запуске.');
  const res = await fetch(body ? "/api/analyze" : "/api/status", {
    signal,
    cache: "no-store",
    ...(body ? { method: "POST", headers: { "X-PPE": "frame" }, body } : {}),
  }).catch((e) => {
    if (signal?.aborted) throw e;
    throw Error("Нет связи с локальным сервером проверки.");
  });
  const result = await res.json().catch(() => {
    throw Error("Сервер распознавания недоступен.");
  });
  if (!res.ok) throw Error(result.error || "Ошибка распознавания");
  return result;
}

async function modelStatus() {
  const target = $("#modelStatus");
  try {
    target.textContent = (await requestPpe()).model + " · локально";
  } catch (e) {
    target.textContent = e.message;
  }
}

function analysisPanel() {
  const target = $("#analysis");
  if (!target) return;
  if (document.body.dataset.static) {
    target.textContent = "Демо работает в браузере. Для распознавания установите локальную версию с Ollama.";
    return;
  }
  const showProgress = (progress) => {
    progress.max = job.total || 1;
    progress.value = job.done;
    target.querySelector('[role="status"]').textContent =
      job.name + " · " + job.done + " из " + (job.total || "…") +
      " кадров · эпизодов " + job.items.length + (job.done ? "" : " · запуск модели…");
  };
  if (job && target.querySelector("progress")) return showProgress(target.querySelector("progress"));
  const file = files.get(fileId),
    last = data.scans?.[fileId];
  const info = last
    ? "<p>Последняя проверка · " +
      esc(last.created) +
      " · " +
      esc(last.model) +
      " · шаг " +
      last.step +
      " с</p><p>Кадров " +
      last.total +
      " · без людей " +
      last.empty +
      " · не всё видно " +
      last.unclear +
      " · эпизодов " +
      last.count +
      "</p>"
    : "";
  target.innerHTML =
    '<div class="scanLine"><strong>Маска и шапочка</strong>' +
    (job
      ? cmd("stopPpe", "Остановить", "", "plain")
      : "<label>Проверять " +
        select(
          "stride",
          [1, 3, 5, 10, 30, 60].map((n) => [
            n,
            n === 1 ? "каждую секунду" : "с шагом " + n + " с",
          ]),
          interval,
        ) +
        "</label>" +
        cmd("startPpe", "Проверить СИЗ", "play", "primary")) +
    "</div>" +
    (job
      ? '<progress aria-label="Обработка кадров"></progress><p role="status"></p>'
      : (file.message ? '<p role="alert">' + esc(file.message) + "</p>" : "") +
        info) +
    "<small>Кадры проверяются локально. Короткие нарушения между кадрами можно пропустить. Решение принимает оператор.</small>";
  if (job) showProgress(target.querySelector("progress"));
}

function mediaEvent(video, name, signal, action) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(fail, 15000);
    function finish(error) {
      clearTimeout(timer);
      video.removeEventListener(name, ready);
      video.removeEventListener("error", fail);
      signal.removeEventListener("abort", fail);
      if (error) reject(error);
      else resolve();
    }
    function ready() {
      finish();
    }
    function fail() {
      finish(
        Error("Не удалось прочитать видео. Попробуйте MP4 с кодеком H.264."),
      );
    }
    video.addEventListener(name, ready);
    video.addEventListener("error", fail);
    signal.addEventListener("abort", fail);
    try {
      action();
    } catch (e) {
      finish(e);
    }
  });
}

function collect(run, row, at) {
  if (!["covered","missing","lowered","unclear","no_person"].includes(row.mask) ||
      !["covered","missing","unclear","no_person"].includes(row.hairnet) ||
      (row.mask === "no_person") !== (row.hairnet === "no_person"))
    throw Error("Получен некорректный ответ модели. Проверьте маску и шапочку.");
  if (row.mask === "no_person") run.empty++;
  if (row.mask === "unclear" || row.hairnet === "unclear") run.unclear++;
  for (const [key, kind] of [
    ["mask", "Маска"],
    ["hairnet", "Шапочка"],
  ]) {
    if (!["lowered", "missing"].includes(row[key])) continue;
    const prev = run.previous[key];
    if (prev && prev.end + run.step === at) {
      prev.end = at;
      continue;
    }
    const event = {
      id: run.synthetic ? key + "-" + at : crypto.randomUUID(),
      source: run.name,
      file: run.id,
      kind,
      at,
      end: at,
      time: stamp(at),
      created: fmtDate(),
      model: row.model,
      reason:
        row.mask === "lowered" && key === "mask"
          ? "Возможно, маска спущена."
          : "Возможно, отсутствует " + kind.toLowerCase() + ".",
    };
    run.previous[key] = event;
    run.items.push(event);
  }
}

// Exercise the same grouping as a video scan, without adding synthetic decisions to a shift.
function episodeExample() {
  const run = {items:[],previous:{},empty:0,unclear:0,step:3,synthetic:true};
  const frames = [
    ["missing","covered"], ["lowered","missing"], ["covered","missing"],
    ["unclear","covered"], ["missing","covered"], ["no_person","no_person"],
    ["missing","covered"],
  ];
  frames.forEach(([mask,hairnet],i) =>
    collect(run,{mask,hairnet,model:"Учебный пример"},i*run.step));
  return {...run,frames};
}

async function checkPpe() {
  if (job || !files.has(fileId)) return;
  const file = files.get(fileId);
  file.message = "";
  interval = Number($("#stride").value);
  const run = (job = {
    id: fileId,
    name: file.name,
    step: interval,
    total: 0,
    done: 0,
    empty: 0,
    unclear: 0,
    previous: {},
    items: [],
    ctrl: new AbortController(),
  });
  const signal = run.ctrl.signal,
    video = document.createElement("video"),
    canvas = document.createElement("canvas");
  video.muted = true;
  video.preload = "auto";
  try {
    analysisPanel();
    const { model } = await requestPpe(null, signal);
    await mediaEvent(video, "loadeddata", signal, () => (video.src = file.url));
    if (video.duration === Infinity)
      await mediaEvent(
        video,
        "seeked",
        signal,
        () => (video.currentTime = 1e9),
      );
    if (!Number.isFinite(video.duration) || video.duration <= 0)
      throw Error("Не удалось определить длительность видео.");
    run.total = Math.ceil(video.duration / run.step);
    if (run.total > 3600)
      throw Error("Больше 3 600 кадров. Увеличьте шаг или разделите видео.");
    const scale = Math.min(
      1,
      1280 / Math.max(video.videoWidth, video.videoHeight),
    );
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    for (let n = 0; n < run.total; n++) {
      const at = n * run.step;
      analysisPanel();
      if (video.currentTime !== at)
        await mediaEvent(
          video,
          "seeked",
          signal,
          () => (video.currentTime = at),
        );
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.9),
      );
      if (!blob) throw Error("Ошибка извлечения кадра.");
      const row = await requestPpe(blob, signal);
      signal.throwIfAborted();
      if (row.model !== model || !row.mask || !row.hairnet)
        throw Error("Неполный ответ модели.");
      collect(run, row, at);
      run.done++;
    }
    signal.throwIfAborted();
    const history = new Set(data.log.map((row) => row[6]));
    const kept = data.marks.filter(
      (e) =>
        e.file !== run.id ||
        !e.model ||
        data.decisions[e.id] ||
        history.has(e.id) ||
        notes.has(e.id),
    );
    const reviewed = kept.filter((e) => e.file === run.id && e.model);
    const fresh = run.items.filter(
      (e) =>
        !reviewed.some(
          (r) => r.kind === e.kind && r.at <= e.end && r.end >= e.at,
        ),
    );
    for (const e of fresh)
      e.reason +=
        " " +
        model +
        " · " +
        stamp(e.at) +
        (e.end > e.at ? " – " + stamp(e.end) : "") +
        " · шаг " +
        run.step +
        " с.";
    const summary = {
      model,
      created: fmtDate(),
      total: run.total,
      empty: run.empty,
      unclear: run.unclear,
      count: run.items.length,
      step: run.step,
    };
    if (
      !save({
        marks: [...fresh, ...kept],
        scans: { ...data.scans, [run.id]: summary },
      })
    )
      throw Error("Результат не сохранён.");
    job = null;
    if (
      (page === "archive" && run.id === fileId) ||
      (page === "safety" && !$("#review textarea")?.value)
    )
      render();
    toast("Проверка завершена · в очередь добавлено " + fresh.length);
  } catch (e) {
    file.message = signal.aborted
      ? "Проверка остановлена. Частичные результаты не записаны."
      : e.message;
    toast(file.message);
  } finally {
    video.removeAttribute("src");
    video.load();
    if (job === run) job = null;
    analysisPanel();
  }
}
