const root = $("#root"),
  key = "ppe-review.v1",
  dialog = $("dialog");
const pages = {
  live: ["cam", "Прямой эфир"],
  cameras: ["grid", "Камеры"],
  archive: ["clock", "Архив"],
  safety: ["eye", "Проверка событий"],
  events: ["list", "Журнал смены"],
  report: ["bars", "Сводка"],
  system: ["sliders", "Система"],
  profile: ["user", "Мой профиль"],
};
const types = [
  "Маска",
  "Шапочка",
  "Спецодежда",
  "Перчатки",
  "Гигиена рук",
  "Другое",
];
const decisions = [
  "Подтверждено",
  "Ложный сигнал",
  "Недостаточно данных",
  "На проверку",
];
const demo = [
  {
    id: "0",
    kind: "Маска",
    time: "08:41:06",
    source: "Санпропускник",
    demo: true,
  },
  {
    id: "1",
    kind: "Шапочка",
    time: "08:41:08",
    source: "Санпропускник",
    demo: true,
  },
];
const defaults = {
  quiet: false,
  compact: false,
  log: [],
  decisions: {},
  marks: [],
  start: "live",
};
let raw,
  data = { ...defaults },
  storageError = false;
try {
  raw = localStorage.getItem(key);
  if (raw) data = { ...data, ...JSON.parse(raw) };
} catch {
  storageError = true;
}
let menu = false,
  selected = "0",
  filter = "all",
  kind = "",
  query = "",
  device = "",
  devices = [],
  page,
  stream,
  request = 0,
  connecting = false,
  liveError = "",
  fileId = "",
  volume = 1;
const files = new Map(),
  notes = new Map();
const records = () => [...data.marks, ...demo];
const getEvent = (id) => records().find((e) => e.id === id);
const pending = () => records().filter((e) => !data.decisions[e.id]);
const status = (e) => data.decisions[e.id] || "На проверке";
const badge = (e) =>
  '<span class="status s' +
  decisions.indexOf(status(e)) +
  '">' +
  esc(status(e)) +
  "</span>";
const stamp = (s) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
const opts = (rows) => rows.map((v) => [v, v]);
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 3200);
}
function save(changes) {
  try {
    if (storageError || localStorage.getItem(key) !== raw)
      throw Error(
        "Проверьте хранилище или обновите страницу. Данные могли измениться в другой вкладке.",
      );
    const next = { ...data, ...changes },
      text = JSON.stringify(next);
    localStorage.setItem(key, text);
    raw = text;
    data = next;
    return true;
  } catch (e) {
    alert("Не сохранено. " + e.message);
    return false;
  }
}
function nav(k) {
  return (
    '<a class="nav ' +
    (page === k ? "on" : "") +
    '" href="#' +
    k +
    '" ' +
    (page === k ? 'aria-current="page"' : "") +
    ">" +
    (data.quiet ? "" : i(pages[k][0])) +
    pages[k][1] +
    (k === "safety"
      ? '<span class="badge">' + pending().length + "</span>"
      : "") +
    "</a>"
  );
}
function go(k) {
  if (location.hash === "#" + k) route();
  else location.hash = k;
}
function route() {
  const id = location.hash.slice(1);
  page = Object.hasOwn(pages, id) ? id : data.start;
  if (!Object.hasOwn(pages, page)) page = "live";
  if (page !== "live") stopLive();
  if (page === "cameras") scan();
  menu = false;
  dialog.close();
  render();
  window.scrollTo(0, 0);
}
function render() {
  const old = $("#recording");
  old?.pause();
  if (old && old.readyState && files.has(old.dataset.file))
    files.get(old.dataset.file).position = old.currentTime;
  document.title = pages[page][1] + " · Контроль СИЗ";
  document.body.className =
    (data.compact ? "compact " : "") +
    (data.collapsed ? "collapse " : "") +
    (menu ? "open" : "");
  root.innerHTML =
    '<aside><div class="brand">' +
    i("cam", 22) +
    'Контроль СИЗ<span class="push"></span>' +
    cmd("menu", "", "panel", "plain", "Свернуть меню") +
    '</div><nav class="rail"><div class="cap">Наблюдение</div>' +
    ["live", "cameras", "archive"].map(nav).join("") +
    '<div class="cap">Контроль смены</div>' +
    ["safety", "events", "report"].map(nav).join("") +
    '<div class="cap">Настройки</div>' +
    nav("system") +
    '</nav><a href="#profile" class="account r' +
    (page === "profile" ? ' on" aria-current="page' : "") +
    '"><span class="face">О</span><span>Оператор<br><small>Мой профиль</small></span><span class="push"></span>' +
    dd +
    "</a></aside><main><header>" +
    cmd("menu", "", "settings", "plain burger", "Открыть меню") +
    "Контроль СИЗ " +
    i("right", 13) +
    pages[page][1] +
    '<span class="push"></span><small>Локальное рабочее место</small><span id="clock"></span></header><section class="wrap"><div class="j flex"><h1>' +
    pages[page][1] +
    '</h1><div id="actions" class="r flex"></div></div>' +
    (storageError
      ? note("Хранилище браузера недоступно. Запись решений заблокирована.")
      : "") +
    '<div id="view"></div></section></main>';
  tick();
  ({
    live: liveView,
    cameras: cameraView,
    archive: archiveView,
    safety: reviewView,
    events: journal,
    report: reportView,
    profile: profileView,
    system: systemView,
  })[page]();
}
function tick() {
  if ($("#clock"))
    $("#clock").textContent = new Date().toLocaleTimeString("ru-RU");
}
setInterval(tick, 1000);
function stopLive() {
  request++;
  connecting = false;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
}
async function scan() {
  try {
    if (!navigator.mediaDevices?.enumerateDevices) throw Error();
    devices = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === "videoinput",
    );
    if (!devices.some((d) => d.deviceId === device)) device = "";
    if (page === "cameras") cameraView();
  } catch {
    if (page === "cameras")
      $("#deviceList").textContent =
        "Браузер не предоставляет список камер. Проверьте разрешения и адрес сайта.";
  }
}
async function connect() {
  stopLive();
  const token = request;
  connecting = true;
  liveError = "";
  liveView();
  try {
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error(
        "Нет доступа к камере по этому адресу. Откройте локальный сайт или HTTPS.",
      );
    const result = await navigator.mediaDevices.getUserMedia({
      video: device ? { deviceId: { exact: device } } : true,
      audio: false,
    });
    if (request !== token || page !== "live") {
      result.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = result;
    connecting = false;
    const track = stream.getVideoTracks()[0];
    track.onended = () => {
      if (token === request) {
        stopLive();
        liveError = "Связь с камерой потеряна. Проверьте подключение.";
        liveView();
      }
    };
    liveView();
    await scan();
  } catch (e) {
    if (token !== request) return;
    stopLive();
    liveError =
      {
        NotAllowedError:
          "Доступ запрещён. Разрешите камеру в настройках браузера и повторите.",
        NotFoundError:
          "Камера не найдена. Подключите устройство или откройте запись.",
        NotReadableError: "Камера занята или недоступна.",
        OverconstrainedError: "Выбранная камера отключена. Выберите другую.",
      }[e.name] || e.message;
    liveView();
  }
}
function queue(list) {
  return (
    list
      .map((e) =>
        cmd(
          "open:" + e.id,
          '<span class="r"><b>' +
            (e.model ? "ИИ · " : "") +
            esc(e.kind) +
            "</b><small>" +
            esc(e.time) +
            '</small></span><span class="source">' +
            esc(e.source) +
            "</span>" +
            badge(e),
          "",
          "queueItem " +
            (page === "safety" && selected === e.id ? "chosen" : ""),
        ),
      )
      .join("") || note("В этой выборке нет событий.")
  );
}
function frame(content, label, tools = "") {
  return (
    '<div class="stage">' +
    content +
    '<div class="stagebar r">' +
    label +
    '<span class="push"></span>' +
    tools +
    cmd("full", "", "expand", "plain", "На весь экран") +
    "</div></div>"
  );
}
function liveView() {
  const active = !!stream,
    track = stream?.getVideoTracks()[0];
  $("#actions").innerHTML =
    cmd("upload", "Открыть видео", "exp") +
    cmd(
      active || connecting ? "stop" : "connect",
      active ? "Отключить" : connecting ? "Отменить" : "Включить камеру",
      active || connecting ? "close" : "cam",
      "primary",
    );
  const name =
    track?.label ||
    devices.find((d) => d.deviceId === device)?.label ||
    "Камера устройства";
  $("#view").innerHTML =
    '<div class="workspace"><section><div class="j flex subhead"><h2>' +
    esc(active ? name : "Санпропускник") +
    '</h2><a href="#cameras" class="link r">Выбор камеры ' +
    i("right", 14) +
    "</a></div>" +
    frame(
      active
        ? '<video id="feed" autoplay muted playsinline></video>'
        : '<img alt="Демонстрационный кадр санпропускника" src="./camera.png">',
      active
        ? '<span class="dot"></span>В эфире'
        : connecting
          ? "Ожидание разрешения · учебный кадр"
          : "Учебный кадр · эфир выключен",
      active ? cmd("mark", "Отметить событие", "plus", "plain") : "",
    ) +
    (liveError
      ? '<p role="alert" class="error">' + esc(liveError) + "</p>"
      : "") +
    '<div class="j flex under">' +
    note(
      active
        ? "Только просмотр. Видео и звук не записываются."
        : "Камера включается по вашему запросу. Можно открыть видео с компьютера.",
    ) +
    (active ? "" : '<a class="link" href="#archive">Архив записей →</a>') +
    '</div></section><section class="railbox"><div class="j subhead"><h2>На проверке</h2><span class="tag">' +
    pending().length +
    "</span></div>" +
    queue(pending().slice(0, 5)) +
    '<a href="#safety" data-do="bucket:0" class="r link more">Открыть очередь ' +
    i("arrow", 15) +
    "</a></section></div>" +
    stats();
  const video = $("#feed");
  if (video) {
    video.srcObject = stream;
    video.play().catch(() => {
      if (video.isConnected) video.controls = true;
    });
  }
}
function cameraView() {
  $("#actions").innerHTML = cmd("scan", "Обновить список", "reset");
  $("#view").innerHTML =
    '<div class="block"><h2>Камеры устройства</h2><div id="deviceList">' +
    (devices.length
      ? table(
          ["Источник", "Выбор", ""],
          devices.map((d, j) => [
            esc(d.label || "Камера " + (j + 1)),
            device === d.deviceId ? "Выбрана" : "",
            cmd("device:" + j, "Выбрать", "cam", "plain link"),
          ]),
        )
      : note("Устройства пока не обнаружены.")) +
    "</div>" +
    note(
      "До выдачи разрешения браузер может скрывать названия камер. Выбор источника не включает эфир.",
    ) +
    cmd("default", "По умолчанию", "cam") +
    '</div><div class="block"><h2>Другие источники</h2>' +
    note(
      "Для проверки ранее снятого материала откройте видеозапись. Сетевые камеры и Macroscop не подключены.",
    ) +
    cmd("upload", "Открыть видео", "plus") +
    "</div>";
}
function fileVideo(id) {
  return (
    '<video controls muted playsinline id="recording" data-file="' +
    id +
    '"></video>'
  );
}
function attach(id, at) {
  const file = files.get(id),
    player = $("#recording");
  if (!file || !player) return;
  player.onloadedmetadata = () => {
    player.currentTime = Math.min(at ?? file.position, player.duration);
    player.playbackRate = volume;
  };
  player.ontimeupdate = () => {
    file.position = player.currentTime;
  };
  player.onerror = () => {
    if (player.isConnected) {
      player
        .closest(".stage")
        .insertAdjacentHTML(
          "afterend",
          '<p class="error">Не удалось прочитать видео. Попробуйте MP4 или WebM с поддерживаемым кодеком.</p>',
        );
      const btn = $('[data-do="mark"]');
      if (btn) btn.disabled = true;
    }
  };
  player.src = file.url;
}
function archiveView() {
  $("#actions").innerHTML = cmd("upload", "Открыть видео", "plus", "primary");
  const file = files.get(fileId);
  $("#view").innerHTML =
    '<div class="workspace"><section><div class="subhead j flex"><h2>Записи</h2>' +
    (file
      ? select(
          "file",
          Array.from(files, ([id, f]) => [id, f.name]),
          fileId,
        )
      : "") +
    "</div>" +
    (file
      ? frame(
          fileVideo(fileId),
          select(
            "speed",
            [0.5, 1, 1.5, 2].map((n) => [n, n + "×"]),
            volume,
          ),
          cmd("rewind", "−10 сек", "", "plain") +
            cmd("skip", "+10 сек", "", "plain") +
            cmd("mark", "Отметить событие", "plus", "plain"),
        )
      : '<div id="drop">' +
        i("play", 34) +
        "<h2>Перетащите видео сюда</h2>" +
        note("MP4 или WebM · можно выбрать несколько файлов") +
        cmd("upload", "Выбрать файлы", "plus") +
        cmd("sample", "Открыть учебный ролик · 5 с", "play", "plain link") +
        "</div>") +
    (file
      ? '<div id="analysis"></div>' +
        cmd("release", "Закрыть запись", "close", "plain link")
      : "") +
    note(
      "Файлы открываются только в этой вкладке. Для перехода к отметке после перезагрузки выберите исходное видео повторно.",
    ) +
    '</section><section class="railbox"><h2 class="subhead">Отметки записи</h2>' +
    queue(
      data.marks.filter((e) => e.file && (file ? e.file === fileId : true)),
    ) +
    "</section></div>";
  if (file) attach(fileId);
  analysisPanel();
}
function addFiles(list) {
  let added = false;
  for (const f of list) {
    if (!f.type.startsWith("video/") && !/\.(mp4|webm|mov)$/i.test(f.name)) {
      toast("Выберите видеофайл");
      continue;
    }
    const id = encodeURIComponent(f.name) + "-" + f.size + "-" + f.lastModified;
    if (!files.has(id))
      files.set(id, { name: f.name, url: URL.createObjectURL(f), position: 0 });
    fileId = id;
    added = true;
  }
  if (added) go("archive");
}
function mark() {
  const player = $("#recording"),
    isFile = page === "archive";
  if (isFile && (!player || player.readyState < 1))
    return toast("Дождитесь загрузки видео");
  if (!isFile && !stream) return;
  player?.pause();
  const at = player?.currentTime,
    source = isFile
      ? files.get(fileId).name
      : stream.getVideoTracks()[0].label || "Камера устройства";
  const e = {
    id: crypto.randomUUID(),
    source,
    created: fmtDate(),
    time: isFile ? stamp(at) : new Date().toLocaleTimeString("ru-RU"),
    file: isFile ? fileId : null,
    at,
  };
  dialog.innerHTML =
    '<form class="stack"><div class="j"><h2>Новое событие</h2>' +
    cmd("close", "", "close", "plain", "Закрыть") +
    "</div><small>" +
    esc(source) +
    " · " +
    esc(e.time) +
    "</small><label>Что проверить " +
    select("type", opts(types), types[0]) +
    '</label><textarea id="reason" placeholder="Что видно в кадре" maxlength="350" rows="3"></textarea>' +
    note(
      isFile
        ? "В журнале сохранится время в записи."
        : "В журнале сохранится отметка времени без изображения и видео.",
    ) +
    '<button class="b primary">Добавить в очередь</button></form>';
  dialog.showModal();
  dialog.querySelector("form").onsubmit = (ev) => {
    ev.preventDefault();
    e.kind = $("#type").value;
    e.reason = $("#reason").value.trim();
    if (save({ marks: [e, ...data.marks] })) {
      dialog.close();
      selected = e.id;
      render();
      toast("Событие добавлено в очередь");
    }
  };
}
function filtered() {
  return records().filter(
    (e) =>
      (!kind || kind === e.kind) &&
      (filter === "all" || filter === status(e)) &&
      [
        e.source,
        e.reason,
        e.kind,
        e.time,
        e.created,
        e.demo ? "учебный" : "",
        e.comment,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
}
function filters() {
  return (
    '<div class="r flex toolbar"><input type="search" id="query" placeholder="Источник, время или текст" value="' +
    esc(query) +
    '">' +
    select("kind", [["", "Все типы"], ...opts(types)], kind) +
    select(
      "filter",
      [
        ["all", "Все статусы"],
        ["На проверке", "На проверке"],
        ...opts(decisions.slice(0, 3)),
      ],
      filter,
    ) +
    cmd("clear", "Сбросить", "reset", "plain link") +
    "</div>"
  );
}
function reviewView() {
  $("#recording")?.pause();
  const rows = filtered(),
    e = rows.find((r) => r.id === selected) || rows[0];
  if (e) selected = e.id;
  $("#actions").innerHTML = cmd("next", "Следующее в очереди", "right");
  $("#view").innerHTML =
    filters() +
    '<div class="reviewGrid"><div><h2 class="subhead">События · ' +
    rows.length +
    '</h2><div class="queueList">' +
    queue(rows) +
    '</div></div><section id="review"></section></div>';
  if (!e) {
    $("#review").innerHTML = note("Измените фильтры, чтобы увидеть события.");
    return;
  }
  const source = e.demo
    ? frame(
        '<img src="./camera.png" alt="Учебный кадр">',
        "Иллюстрация · оба учебных события на одном кадре",
      )
    : e.file && files.has(e.file)
      ? frame(
          fileVideo(e.file),
          "Отметка · " + e.time,
          cmd("seek", "К отметке", "clock", "plain"),
        )
      : e.file
        ? '<div class="empty">' +
          note("Для проверки откройте исходное видео в архиве.") +
          cmd("upload", "Открыть видео", "plus") +
          "</div>"
        : note("Ручная отметка прямого эфира. Видео не записывалось.");
  $("#review").innerHTML =
    '<div class="j flex subhead"><h2>' +
    esc(e.kind) +
    " · " +
    esc(e.time) +
    "</h2>" +
    badge(e) +
    "</div>" +
    source +
    note(esc(e.source) + (e.created ? " · " + esc(e.created) : "")) +
    (e.reason ? "<p>" + esc(e.reason) + "</p>" : "") +
    (data.log.find((r) => r[6] === e.id)?.[3]
      ? note(
          "Последний комментарий · " +
            esc(data.log.find((r) => r[6] === e.id)[3]),
        )
      : "") +
    '<textarea id="comment" rows="2" maxlength="350" placeholder="Комментарий к решению">' +
    esc(notes.get(e.id) || "") +
    '</textarea><div class="r flex">' +
    ["Подтвердить", "Ложный сигнал", "Недостаточно данных", "Вернуть в очередь"]
      .map((name, j) =>
        j === 3 && !data.decisions[e.id]
          ? ""
          : cmd(
              "resolve:" + j,
              name,
              j === 0 ? "tick" : "",
              j === 0 ? "primary" : "",
            ),
      )
      .join("") +
    "</div>";
  if (e.file) attach(e.file, e.at);
}
function resolve(j) {
  const e = getEvent(selected),
    dec = { ...data.decisions },
    comment = $("#comment").value.trim();
  if (dec[e.id] === decisions[j] && !comment)
    return toast("Это решение уже сохранено");
  if (j === 3) delete dec[e.id];
  else dec[e.id] = decisions[j];
  const row = [
    fmtDate(),
    e.kind,
    decisions[j],
    comment,
    e.source,
    e.time,
    e.id,
  ];
  if (
    save({
      decisions: dec,
      log: [row, ...data.log],
      marks: data.marks.map((m) => (m.id === e.id ? { ...m, comment } : m)),
    })
  ) {
    notes.delete(e.id);
    render();
    toast("Решение сохранено");
  }
}
const headers = [
  "Проверено",
  "Тип",
  "Решение",
  "Комментарий",
  "Источник",
  "Время события",
  "ID",
];
function journal() {
  $("#actions").innerHTML = cmd("csv", "Выгрузить журнал", "exp");
  const list = filtered();
  $("#view").innerHTML =
    filters() +
    (list.length
      ? table(
          ["Время", "Событие", "Источник", "Статус", ""],
          list.map((e) => [
            esc(e.time),
            esc(e.kind),
            esc(e.source),
            badge(e),
            cmd("open:" + e.id, "Открыть", "eye", "plain link"),
          ]),
        )
      : note("Событий по фильтру нет.")) +
    '<section class="block"><h2>История всех решений · ' +
    data.log.length +
    "</h2>" +
    (data.log.length
      ? table(
          headers.slice(0, 6),
          data.log.map((r) =>
            Array.from({ length: 6 }, (_, j) => esc(r[j] ?? "—")),
          ),
        )
      : note("Решений пока нет.")) +
    "</section>";
}
function stats() {
  return (
    '<div class="totals">' +
    ["На проверке", ...decisions.slice(0, 3)]
      .map((s, j) =>
        cmd(
          "bucket:" + j,
          "<span>" +
            s +
            "</span><strong>" +
            records().filter((e) => status(e) === s).length +
            "</strong>",
          "",
          "plain",
        ),
      )
      .join("") +
    "</div>"
  );
}
function reportView() {
  const rows = types
    .map((t) => {
      const a = records().filter((e) => e.kind === t);
      return [
        t,
        a.length,
        ...["На проверке", ...decisions.slice(0, 3)].map(
          (s) => a.filter((e) => status(e) === s).length,
        ),
      ];
    })
    .filter((r) => r[1]);
  $("#view").innerHTML =
    stats() +
    note(
      "Все события этого браузера, включая два учебных. Учитывается последнее решение оператора.",
    ) +
    table(
      [
        "Тип",
        "Всего",
        "На проверке",
        "Подтверждено",
        "Ложные",
        "Недостаточно данных",
      ],
      rows,
    );
  $("#actions").innerHTML = cmd("summary", "Выгрузить сводку", "exp");
  $('[data-do="summary"]').onclick = () =>
    csv([
      [
        "Тип",
        "Всего",
        "На проверке",
        "Подтверждено",
        "Ложные",
        "Недостаточно данных",
      ],
      ...rows,
    ]);
}
function systemView() {
  $("#view").innerHTML =
    '<section class="block"><h2>Состояние рабочего места</h2>' +
    table(
      ["Компонент", "Состояние"],
      [
        [
          "Доступ к API камеры",
          navigator.mediaDevices?.getUserMedia
            ? "Поддерживается браузером"
            : "Недоступен",
        ],
        ["Камера", "Выключена"],
        ["Видео в текущей вкладке", files.size],
        [
          "Автоматическое распознавание",
          '<span id="modelStatus">Проверяем…</span>',
        ],
        ["Хранилище решений", storageError ? "Ошибка" : "Этот браузер"],
        ["Записей в истории", data.log.length],
      ],
    ) +
    note(
      "При выходе из прямого эфира камера отключается. Записи открываются локально, в журнале остаются имя источника, время и комментарий.",
    ) +
    "</section>";
  $("#actions").innerHTML = cmd("refresh", "Обновить", "reset");
  modelStatus();
}
function profileView() {
  $("#view").innerHTML =
    '<div class="block stack"><h2>Меню слева</h2>' +
    tabs(
      "quiet",
      ["А · Значки и текст", "Б · Только текст"],
      +data.quiet,
      "switch",
    ) +
    "<label>При открытии сайта " +
    select(
      "start",
      Object.entries(pages)
        .filter(([k]) => k !== "profile")
        .map(([k, a]) => [k, a[1]]),
      data.start,
    ) +
    '</label><label><input id="dense" type="checkbox" ' +
    (data.compact ? "checked" : "") +
    "> Компактные таблицы</label>" +
    note("Настройки сохраняются в этом браузере.") +
    "</div>";
}
function resetFilter() {
  kind = query = "";
  filter = "all";
}
function updateFilter() {
  if (page === "safety") reviewView();
  else journal();
}
document.addEventListener("input", (e) => {
  if (e.target.id === "comment") notes.set(selected, e.target.value);
  if (e.target.id === "query") {
    const pos = e.target.selectionStart;
    query = e.target.value;
    updateFilter();
    $("#query").focus();
    $("#query").setSelectionRange(pos, pos);
  }
});
document.onchange = (e) => {
  const el = e.target;
  if (el.id === "filter" || el.id === "kind") {
    filter = $("#filter").value;
    kind = $("#kind").value;
    updateFilter();
  }
  if (el.id === "start") save({ start: el.value });
  if (el.id === "dense") save({ compact: el.checked });
  if (el.id === "speed") {
    volume = +el.value;
    $("#recording").playbackRate = volume;
  }
  if (el.id === "file") {
    fileId = el.value;
    render();
  }
  if (el.id === "picker") {
    addFiles(el.files);
    el.value = "";
  }
};
document.onclick = async (ev) => {
  const b = ev.target.closest("[data-do]");
  if (!b) {
    if (ev.target.closest("aside a") && menu) {
      menu = false;
      document.body.classList.remove("open");
    }
    return;
  }
  const [action, arg] = b.dataset.do.split(":"),
    n = +arg;
  switch (action) {
    case "menu":
      if (innerWidth <= 940) menu = !menu;
      else save({ collapsed: !data.collapsed });
      document.body.classList.toggle("open", menu);
      document.body.classList.toggle("collapse", !!data.collapsed);
      break;
    case "quiet":
      if (save({ quiet: !!n })) render();
      break;
    case "full":
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await b.closest(".stage").requestFullscreen();
      } catch {
        toast("Полноэкранный режим недоступен");
      }
      break;
    case "connect":
      if (!connecting) connect();
      break;
    case "startPpe":
      await checkPpe();
      break;
    case "stopPpe":
      job?.ctrl.abort();
      break;
    case "release":
      if (job?.id === fileId) job.ctrl.abort();
      $("#recording")?.pause();
      URL.revokeObjectURL(files.get(fileId).url);
      files.delete(fileId);
      fileId = files.keys().next().value || "";
      render();
      break;
    case "stop":
      stopLive();
      liveView();
      break;
    case "scan":
      scan();
      break;
    case "device":
      device = devices[n].deviceId;
      go("live");
      break;
    case "default":
      device = "";
      go("live");
      break;
    case "mark":
      mark();
      break;
    case "close":
      dialog.close();
      break;
    case "sample":
      try {
        const response = await fetch("./sample.mp4");
        if (!response.ok) throw Error();
        addFiles([
          new File([await response.blob()], "Учебный ролик.mp4", {
            type: "video/mp4",
            lastModified: 1,
          }),
        ]);
      } catch {
        toast("Учебный ролик недоступен");
      }
      break;
    case "upload":
      $("#picker").click();
      break;
    case "seek":
      $("#recording").currentTime = getEvent(selected).at;
      break;
    case "skip":
    case "rewind": {
      const player = $("#recording");
      if (Number.isFinite(player.duration))
        player.currentTime = Math.max(
          0,
          Math.min(
            player.duration,
            player.currentTime + (action === "skip" ? 10 : -10),
          ),
        );
      break;
    }
    case "clear":
      resetFilter();
      updateFilter();
      break;
    case "bucket":
      resetFilter();
      filter = ["На проверке", ...decisions][n];
      go("safety");
      break;
    case "open":
      selected = arg;
      if (page !== "safety") resetFilter();
      go("safety");
      break;
    case "next": {
      const list = filtered().filter((e) => !data.decisions[e.id]);
      if (!list.length) {
        toast("Нет событий для проверки по этому фильтру");
        break;
      }
      selected =
        list[(list.findIndex((e) => e.id === selected) + 1) % list.length].id;
      reviewView();
      break;
    }
    case "resolve":
      resolve(n);
      break;
    case "refresh":
      render();
      break;
    case "csv":
      csv([
        headers,
        ...data.log.map((r) =>
          headers.map((_, j) => {
            const x = String(r[j] ?? "");
            return /^\s*[=+@-]/.test(x) ? "'" + x : x;
          }),
        ),
      ]);
      break;
  }
};
document.ondragover = (e) => {
  if (page === "archive") e.preventDefault();
};
document.ondrop = (e) => {
  if (page === "archive") {
    e.preventDefault();
    addFiles(e.dataTransfer.files);
  }
};
window.onhashchange = route;
window.addEventListener("pagehide", () => {
  stopLive();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) render();
});
route();
