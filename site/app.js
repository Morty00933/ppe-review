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
  compare: ["flask", "Модели"],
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
  theme: "auto",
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
  if (page !== "cameras") closeGrid();
  menu = false;
  dialog.close();
  render();
  if (page === "cameras") scan();
  window.scrollTo(0, 0);
}
const mediaPages = ["live", "cameras", "archive"];
const layouts = [["auto", "По разделам"], ["light", "Светлая"], ["dark", "Тёмная"]];
function applyTheme() {
  const mode = data.theme || "auto";
  const dark = mode === "auto" ? mediaPages.includes(page) : mode === "dark";
  document.body.dataset.theme = dark ? "dark" : "light";
  document.body.dataset.view = page;
  document.body.dataset.layout = mediaPages.includes(page) ? "media" : page === "safety" ? "review" : "desk";
  const toggle = $('[data-do="theme"]');
  toggle.innerHTML = i(dark ? "sun" : "moon", 20);
  toggle.title = dark ? "Включить светлую тему" : "Включить тёмную тему";
  toggle.setAttribute("aria-label", toggle.title);
  if ($("#appearance")) $("#appearance").value = mode;
}
function render() {
  const old = $("#recording");
  old?.pause();
  if (old && old.readyState && files.has(old.dataset.file))
    files.get(old.dataset.file).position = old.currentTime;
  stopTimeline();
  document.title = pages[page][1] + " · Контроль СИЗ";
  document.body.className =
    (data.compact ? "compact " : "") +
    (data.collapsed ? "collapse " : "") +
    (menu ? "open" : "");
  const brand = '<a class="brand" href="#live">' + i("cam", 21) + "Контроль СИЗ</a>";
  root.innerHTML =
    '<aside><div class="brandRow">' + brand +
    cmd("menu", "", "panel", "plain", "Свернуть меню") +
    '</div><nav class="rail" aria-label="Разделы"><div class="cap">Наблюдение</div>' +
    mediaPages.map(nav).join("") +
    '<div class="cap">Контроль смены</div>' +
    ["safety", "events", "report", "compare"].map(nav).join("") +
    '<div class="cap">Настройки</div>' + nav("system") +
    '</nav><a href="#profile" class="account r' +
    (page === "profile" ? ' on" aria-current="page' : "") +
    '"><span class="face">' + i("user",20) + '</span><span>Оператор<br><small>Мой профиль</small></span></a></aside>' +
    '<button class="dismiss" data-do="menu" aria-label="Закрыть меню"></button><main><header>' +
    cmd("menu", "", "settings", "plain burger", "Открыть меню") + brand +
    '<span class="crumb">' + i("right",14) + pages[page][1] + '</span><span class="push"></span>' +
    '<small id="clock"></small>' + cmd("theme", "", "", "plain") +
    '<a class="user" href="#profile" title="Мой профиль" aria-label="Мой профиль">' + i("user",21) +
    '</a></header><section class="wrap"><div class="j flex title"><h1>' +
    pages[page][1] +
    '</h1><div id="actions" class="r flex"></div></div>' +
    (storageError
      ? note("Хранилище браузера недоступно. Запись решений заблокирована.")
      : "") +
    '<div id="view"></div></section></main>';
  applyTheme();
  tick();
  ({
    live: liveView,
    cameras: cameraView,
    archive: archiveView,
    safety: reviewView,
    events: journal,
    report: reportView,
    compare: frameReview.show,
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
const previews = new Map();
let scanId = 0;
function closePreview(id) {
  const entry = previews.get(id);
  previews.delete(id);
  entry?.stream?.getTracks().forEach(t => t.stop());
}
function closeGrid() {
  scanId++;
  for (const id of previews.keys()) closePreview(id);
}
async function previewCamera(index) {
  const d = devices[index];
  if (!d || page !== "cameras") return;
  let id = d.deviceId;
  if (previews.has(id)) {
    closePreview(id);
    cameraView();
    return;
  }
  const entry = {};
  previews.set(id, entry);
  cameraView();
  try {
    const feed = await navigator.mediaDevices.getUserMedia({
      audio: false, video: id ? { deviceId: { exact: id }, width: { ideal: 640 } } : true,
    });
    if (page !== "cameras" || previews.get(id) !== entry) {
      feed.getTracks().forEach(t => t.stop());
      return;
    }
    const track = feed.getVideoTracks()[0];
    entry.stream = feed;
    track.onended = () => {
      if (previews.get(id) === entry) {
        closePreview(id);
        cameraView();
        toast("Камера отключена");
      }
    };
    // После первого разрешения браузер раскрывает идентификатор устройства.
    const realId = track.getSettings().deviceId;
    if (!id && realId) {
      previews.delete(id);
      id = realId;
      previews.set(id, entry);
      await scan();
    } else cameraView();
  } catch {
    if (previews.get(id) !== entry) return;
    closePreview(id);
    cameraView();
    toast("Не удалось открыть камеру. Проверьте доступ и подключение.");
  }
}
async function scan() {
  const token = ++scanId;
  try {
    if (!navigator.mediaDevices?.enumerateDevices) throw Error();
    const list = await navigator.mediaDevices.enumerateDevices();
    if (token !== scanId) return;
    devices = list.filter(d => d.kind === "videoinput");
    if (!devices.some(d => d.deviceId === device)) device = "";
    if (page === "cameras") {
      for (const id of previews.keys())
        if (!devices.some(d => d.deviceId === id)) closePreview(id);
      cameraView();
    }
  } catch {
    if (page === "cameras" && token === scanId) {
      closeGrid();
      devices = [];
      cameraView();
      $("#deviceList").textContent = "Нет доступа к списку камер. Проверьте разрешения браузера и адрес сайта.";
    }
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
          (e.demo ? '<img class="thumb" src="./camera.png" alt="">' : '<span class="thumb">' + i(e.file ? "play" : "cam") + '</span>') +
          '<span class="r"><b>' +
            (e.demo ? "Пример · " : e.model ? "ИИ · " : "") +
            esc(e.kind) +
            "</b><small>" +
            esc(e.time) + (e.end > e.at ? " – " + stamp(e.end) : "") +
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
    '<div class="subhead"><h2>Камеры устройства</h2><span class="tag">' + devices.length + '</span></div>' +
    '<div class="camGrid" id="deviceList">' +
    (devices.map((d, j) => {
      const feed = previews.get(d.deviceId);
      const label = d.label || "Камера " + (j + 1);
      return '<section class="camera"><div class="camFrame">' +
        (feed?.stream ? '<video muted autoplay playsinline id="camera' + j + '"></video>'
          : i("cam", 35) + '<span>' + (feed ? "Ожидаем разрешение" : "Предпросмотр выключен") + '</span>') +
        '</div><div class="j flex"><b>' + esc(label) + '</b>' +
        (d.deviceId && device === d.deviceId ? '<small>Выбрана</small>' : '') + '</div><div class="r flex">' +
        cmd("preview:" + j, feed ? (feed.stream ? "Отключить" : "Отменить") : "Предпросмотр", feed ? "close" : "play") +
        cmd("device:" + j, "Выбрать", "cam", "plain link") + '</div></section>';
    }).join("") || note("Камеры не найдены. Проверьте подключение или откройте запись.")) +
    '</div><div class="under r flex">' + cmd("default", "По умолчанию", "cam") +
    note("Выбор источника не включает эфир. Предпросмотр отключится при выходе из раздела.") +
    '</div><div class="block"><h2>Записи с других камер</h2>' +
    note("Можно открыть файлы с компьютера. Сетевые камеры и Macroscop не подключены.") +
    cmd("upload", "Открыть видео", "plus") + "</div>";
  devices.forEach((d, j) => {
    const player = $("#camera" + j);
    if (player) {
      player.srcObject = previews.get(d.deviceId).stream;
      player.play().catch(() => { player.controls = true; });
    }
  });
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
    if (!player.isConnected) return;
    player.currentTime = Math.min(at ?? file.position, player.duration);
    player.playbackRate = volume;
  };
  player.ontimeupdate = () => {
    if (!player.isConnected) return;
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
  if (page === "archive") {
    const ready = () => {
      if (Number.isFinite(player.duration) && player.duration > 0) {
        player.removeEventListener("durationchange", ready);
        filmstrip(player, file);
      }
    };
    player.addEventListener("durationchange", ready);
  }
  player.src = file.url;
}
let timelineJob;
function stopTimeline() {
  timelineJob?.abort();
  timelineJob = null;
}
async function filmstrip(player, file) {
  const panel = $("#timeline");
  if (!panel || !player.isConnected || !Number.isFinite(player.duration) || player.duration <= 0) return;
  stopTimeline();
  const duration = player.duration;
  const marks = data.marks.filter(e => e.file === player.dataset.file && e.at <= duration);
  panel.innerHTML = '<div class="j"><time id="elapsed"></time><span>' + stamp(duration) +
    '</span></div><div class="strip"><canvas width="1440" height="90"></canvas>' +
    marks.map(e => '<button class="marker" data-do="locate:' + esc(e.id) +
      '" title="' + esc(e.kind + " · " + e.time) + '" aria-label="' + esc(e.kind + " · " + e.time) +
      '" style="left:' + Math.min(99, e.at / duration * 100) +
      '%;width:' + Math.max(.6, (Math.min(e.end ?? e.at, duration) - e.at) * 100 / duration) +
      '%"></button>').join("") + '<span id="head"></span></div>' +
    '<input aria-label="Время воспроизведения" type="range" min="0" max="' + duration +
    '" step="any" id="scrub" value="0">';
  const ruler = document.createElement("div");
  ruler.className = "ticks";
  ruler.setAttribute("aria-hidden", "true");
  for (let j = 0; j <= 12; j++) ruler.append(document.createElement("span"));
  $(".strip").before(ruler);
  const slider = $("#scrub");
  function paint() {
    if (!slider.isConnected) return;
    slider.value = player.currentTime;
    $("#elapsed").textContent = stamp(player.currentTime);
    $("#head").style.left = 100 * player.currentTime / duration + "%";
  }
  slider.oninput = () => { player.currentTime = +slider.value; paint(); };
  $(".strip canvas").onclick = ev => {
    const rect = ev.currentTarget.getBoundingClientRect();
    player.currentTime = duration * (ev.clientX - rect.left) / rect.width;
    paint();
  };
  player.addEventListener("timeupdate", paint);
  paint();
  const canvas = $(".strip canvas"), ctx = canvas.getContext("2d");
  if (file.strip) {
    ctx.drawImage(file.strip, 0, 0);
    return;
  }
  const ctrl = timelineJob = new AbortController();
  const probe = document.createElement("video");
  probe.muted = true;
  try {
    await mediaEvent(probe, "loadeddata", ctrl.signal, () => { probe.src = file.url; });
    const ratio = Math.min(probe.videoWidth / 160, probe.videoHeight / 90);
    for (let n = 0; n < 9; n++) {
      await mediaEvent(probe, "seeked", ctrl.signal, () => { probe.currentTime = duration * (n + .5) / 9; });
      ctx.drawImage(probe, (probe.videoWidth - 160 * ratio) / 2, (probe.videoHeight - 90 * ratio) / 2,
        ratio * 160, ratio * 90, 160 * n, 0, 159, 90);
    }
    // Сохраняем только пиксели ленты, без ссылки на старую страницу и плеер.
    file.strip = document.createElement("canvas");
    file.strip.width = canvas.width;
    file.strip.height = canvas.height;
    file.strip.getContext("2d").drawImage(canvas, 0, 0);
  } catch {
    if (!ctrl.signal.aborted) canvas.hidden = true;
  } finally {
    probe.removeAttribute("src");
    probe.load();
    if (timelineJob === ctrl) timelineJob = null;
  }
}
function inspectMark(id) {
  const e = getEvent(id);
  if (!e || e.file !== fileId) return;
  selected = id;
  const player = $("#recording");
  player.pause();
  player.currentTime = e.at;
  $("#markDetails").innerHTML = '<div class="subhead"><h2>' + esc(e.kind) + '</h2>' +
    badge(e) + '</div><b>' + esc(e.time) + (e.end > e.at ? " – " + stamp(e.end) : "") +
    '</b>' + (e.reason ? note(esc(e.reason)) : "") + decisionPanel(e);
  all(".marker").forEach(el => el.classList.toggle("picked", el.dataset.do === "locate:" + id));
  all(".queueItem").forEach(el => el.classList.toggle("chosen", el.dataset.do === "open:" + id));
}
function archiveView() {
  $("#actions").innerHTML = cmd("upload", "Открыть видео", "plus", "primary");
  const file = files.get(fileId);
  const marks = data.marks.filter(e => e.file && (file ? e.file === fileId : true));
  $("#view").innerHTML =
    '<div class="workspace"><section class="recordArea"><div class="subhead j flex"><h2>' +
    (file ? "Запись" : "Учебная запись") + "</h2>" +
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
      : '<button id="drop" data-do="sample"><img src="./camera.png" alt="Санпропускник">' +
        '<span class="playIcon">' + i("play",32) + '</span><span class="sampleTitle">Открыть учебный ролик · 5 с</span></button>' +
        '<div class="j flex import">' + note("Перетащите видео сюда · MP4 или WebM") +
        cmd("upload", "Выбрать файлы", "plus") + '</div>') +
    (file ? '<div id="timeline"></div>' : "") +
    '</section><section class="railbox"><h2 class="subhead">Отметки записи</h2>' +
    (file ? '<div id="markDetails"></div>' : "") +
    (marks.length ? queue(marks) : note(file
      ? "Остановите видео и нажмите «Отметить событие». После сохранения выберите метку на ленте."
      : "Откройте учебный ролик или свою запись. Отметьте момент, который нужно проверить.")) +
    '</section><section class="analysisArea">' +
    (file
      ? '<div id="analysis"></div>' +
        cmd("release", "Закрыть запись", "close", "plain link")
      : "") +
    note(
      "Файлы открываются только в этой вкладке. Для перехода к отметке после перезагрузки выберите исходное видео повторно.",
    ) +
    "</section></div>";
  if (file) attach(fileId);
  analysisPanel();
}
function addFiles(list, sample = false) {
  let added = false;
  for (const f of list) {
    if (!f.type.startsWith("video/") && !/\.(mp4|webm|mov)$/i.test(f.name)) {
      toast("Выберите видеофайл");
      continue;
    }
    const id = encodeURIComponent(f.name) + "-" + f.size + "-" + f.lastModified;
    if (!files.has(id))
      files.set(id, { name: f.name, sample, url: URL.createObjectURL(f), position: 0 });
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
    '<div class="r flex toolbar"><input type="search" id="query" aria-label="Поиск событий" placeholder="Источник, время или текст" value="' +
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
function detailLens(e) {
  const source = $("#review .stage img, #review .stage video");
  const lens = $("#lens");
  if (!source || !lens) return;
  const canvas = $("#detailCrop"), ctx = canvas.getContext("2d");
  const still = source.tagName === "IMG";
  // У учебного материала есть начальная область, у загруженных записей это центр.
  const tutorial = e.demo || files.get(e.file)?.sample;
  let x = tutorial ? .525 : .5;
  let y = tutorial ? (e.kind === "Маска" ? .216 : .124) : .5;
  let magnification = 4;
  function paint() {
    const width = source.videoWidth || source.naturalWidth;
    const height = source.videoHeight || source.naturalHeight;
    if (!width || !height || (!still && source.readyState < 2)) return;
    const size = Math.min(width, height) * 1.3 / magnification;
    const left = Math.max(0, Math.min(width - size, x * width - size / 2));
    const top = Math.max(0, Math.min(height - size, y * height - size / 2));
    ctx.drawImage(source, left, top, size, size, 0, 0, canvas.width, canvas.height);
    lens.style.left = 100 * left / width + "%";
    lens.style.top = 100 * top / height + "%";
    lens.style.width = 100 * size / width + "%";
    lens.style.height = 100 * size / height + "%";
    lens.hidden = false;
  }
  const pick = $("#cropTarget");
  pick.onclick = ev => {
    if (!ev.detail) { x = y = .5; }
    else {
      const rect = pick.getBoundingClientRect();
      x = (ev.clientX - rect.left) / rect.width;
      y = (ev.clientY - rect.top) / rect.height;
    }
    paint();
  };
  pick.onkeydown = ev => {
    const moves = { ArrowRight:[1,0], ArrowLeft:[-1,0], ArrowDown:[0,1], ArrowUp:[0,-1] };
    const delta = moves[ev.key];
    if (!delta) return;
    ev.preventDefault();
    x = Math.max(0, Math.min(1, x + delta[0] * .04));
    y = Math.max(0, Math.min(1, y + delta[1] * .04));
    paint();
  };
  $("#magnify").oninput = ev => { magnification = +ev.target.value; paint(); };
  for (const event of ["load","loadeddata","seeked","timeupdate","pause"]) source.addEventListener(event, paint);
  paint();
}
function decisionPanel(e) {
  const previous = data.log.find(row => row[6] === e.id)?.[3];
  return (previous ? note("Последний комментарий · " + esc(previous)) : "") +
    '<label class="comment">Комментарий<textarea id="comment" rows="3" maxlength="350" placeholder="Что видно в кадре">' +
    esc(notes.get(e.id) || "") + '</textarea></label><div class="decisions">' +
    ["Подтвердить", "Ложный сигнал", "Недостаточно данных", "Вернуть в очередь"]
      .map((name, j) => j === 3 && !data.decisions[e.id] ? "" :
        cmd("resolve:" + j, name, j === 0 ? "tick" : "", j === 0 ? "primary" : ""))
      .join("") + "</div>";
}
function reviewView() {
  $("#recording")?.pause();
  const rows = filtered(),
    e = rows.find((r) => r.id === selected) || rows[0];
  if (e) selected = e.id;
  $("#actions").innerHTML = cmd("jumpQueue", "К очереди", "list", "jump") + cmd("next", "Следующее", "right");
  $("#view").innerHTML =
    '<div class="reviewGrid"><div id="queue"><h2>Очередь <span class="tag">' +
    rows.length + '</span></h2>' + filters() + '<div class="queueList">' +
    queue(rows) +
    '</div></div><section id="review"></section></div>';
  if (!e) {
    $("#actions").replaceChildren();
    $("#review").innerHTML = note("Событий нет. Проверьте фильтры или откройте другую запись.") +
      '<a class="b" href="#archive">Открыть архив</a>';
    return;
  }
  const available = e.demo || (e.file && files.has(e.file));
  const media = e.demo ? '<img src="./camera.png" alt="Учебный кадр">' : fileVideo(e.file);
  const source = available ? frame(
    '<div class="mediaFrame">' + media +
    '<button id="cropTarget" aria-label="Выберите участок кадра мышью или стрелками"><span id="lens" hidden></span></button></div>',
    e.demo ? "Учебный кадр" : "Отметка · " + esc(e.time),
    e.demo ? "" : cmd("seek", "К отметке", "clock", "plain"),
  ) : e.file
    ? '<div class="empty">' + note("Откройте исходное видео, чтобы проверить кадр.") +
      cmd("upload", "Открыть видео", "plus") + "</div>"
    : note("Ручная отметка прямого эфира. Видео не записывалось.");
  const heading = e.demo && e.kind === "Маска" ? "Маска ниже носа" : e.kind;
  $("#review").innerHTML =
    '<div class="reviewMain"><div class="subhead"><h2>' + esc(heading) +
    '</h2>' + badge(e) + '</div><p class="meta">' + esc(e.source) + ' · ' +
    esc(e.time) + (e.end > e.at ? " – " + stamp(e.end) : "") + '</p>' + source +
    (available ? note("Выберите область на кадре мышью, касанием или стрелками.") : "") +
    (e.reason ? "<p>" + esc(e.reason) + "</p>" : "") +
    (e.created ? note("Добавлено · " + esc(e.created)) : "") +
    (e.demo ? note("Оба учебных события используют одну иллюстрацию.") : "") +
    '</div><div class="inspector"><h2>Детали</h2>' +
    (available ? '<canvas id="detailCrop" width="520" height="520" aria-label="Увеличенная область кадра"></canvas>' +
      '<label class="zoom">Масштаб<input id="magnify" type="range" min="2" max="9" value="4"></label>' : "") +
    decisionPanel(e) + '</div>';
  if (e.file) attach(e.file, e.at);
  if (available) detailLens(e);
  const chosen = $(".queueList .chosen");
  if (chosen) $(".queueList").scrollTop = chosen.offsetTop - 8;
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
    '<div class="block stack profile"><h2>Оформление</h2><label>Тема ' +
    select("appearance", layouts, data.theme || "auto") + "</label>" +
    note("В режиме «По разделам» видео открывается в тёмной теме, журнал и проверка событий — в светлой.") +
    '<h2>Навигация</h2>' +
    tabs(
      "quiet",
      ["Значки и текст", "Только текст"],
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
  if (el.id === "dense" && save({ compact: el.checked })) document.body.classList.toggle("compact", data.compact);
  if (el.id === "appearance") {
    save({theme: el.value});
    applyTheme();
  }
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
    case "theme":
      if (save({theme: document.body.dataset.theme === "dark" ? "light" : "dark"})) applyTheme();
      break;
    case "preview":
      await previewCamera(n);
      break;
    case "locate":
      inspectMark(arg);
      break;
    case "menu":
      if (innerWidth <= 1160) menu = !menu;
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
        ], true);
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
      if (page === "safety") {
        reviewView();
        if (innerWidth <= 800) $("#review").scrollIntoView();
      } else go("safety");
      break;
    case "jumpQueue":
      $("#queue").scrollIntoView();
      $("#query").focus({preventScroll:true});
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
document.addEventListener("keydown", e => {
  if (menu && e.key === "Escape") {
    menu = false;
    document.body.classList.remove("open");
    $(".burger").focus();
  }
});
window.onhashchange = route;
window.addEventListener("pagehide", () => {
  stopLive();
  closeGrid();
  stopTimeline();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) render();
});
route();
