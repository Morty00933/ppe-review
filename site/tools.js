const icons = {
  moon: "M20 15.3A9 9 0 0 1 8.7 4 9 9 0 1 0 20 15.3Z",
  sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0",
  down: "M6 9l6 6 6-6",
  right: "M9 5l7 7-7 7",
  left: "M15 5l-7 7 7 7",
  cal: "M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4",
  search: "M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5",
  exp: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  tick: "M4 12l5 5L20 6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2",
  edit: "M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4",
  plus: "M4 12h16M12 4v16",
  filter: "M3 7h6m4 0h8M3 17h11m4 0h3M9 5h4v4H9zM14 15h4v4h-4z",
  book: "M5 3h14v18l-7-5-7 5z",
  box: "M2 7l10-5 10 5v10l-10 5-10-5zM2 7l10 5 10-5M12 12v10M7 5l10 5",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  chart: "M3 4v16h18M6 15l5-6 4 3 6-8",
  bars: "M5 20V9M12 20V3M19 20V13",
  cam: "M2 6h13v13H2zM15 10l7-4v12l-7-4",
  expand: "M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6",
  pause: "M8 5v14M16 5v14",
  close: "M5 5l14 14M19 5L5 19",
  back: "M11 5l-8 7 8 7M3 12h18",
  alert: "M12 3L2 21h20zM12 10v4m0 3v.2",
  save: "M4 3h13l4 4v14H3V3z M8 3v6h8V3M7 21v-8h10v8",
  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  play: "M6 4l13 8L6 20z",
  arrow: "M3 12h17M14 6l6 6-6 6",
  settings: "M4 7h16M4 12h16M4 17h16",
};
const icon = (k, s = 18) =>
  '<svg width="' +
  s +
  '" height="' +
  s +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';

Object.assign(icons, {
  star: "M12 2.8l2.9 6 6.7.9-4.9 4.7 1.2 6.6-5.9-3.1L6.1 21l1.2-6.6-4.9-4.7 6.7-.9z",
  panel: "M3 4h18v16H3z M9 4v16",
  sliders: "M4 5h16M4 12h16M4 19h16M9 3v4M15 10v4M7 17v4",
  flask: "M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8",
  people:
    "M15 21v-2q0-5-6-5t-6 5v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4q6 4 0 7M17 14q5 1 5 7",
  menu: "M5 12h.2M12 12h.2M19 12h.2",
  home: "M3 10l9-7 9 7v11h-7v-7h-4v7H3z",
  user: "M4 21q0-7 8-7t8 7M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  bell: "M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 2 4 0",
  grip: "M9 5h.2M9 12h.2M9 19h.2M15 5h.2M15 12h.2M15 19h.2",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5M12 7v.5",
  list: "M9 5h12M9 12h12M9 19h12M3 5h.5M3 12h.5M3 19h.5",
  pin: "M6 3h12l-2 8 4 4H4l4-4zM12 15v7",
  target:
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
});
Object.assign(icons, {
  home: "M3 4h7v7H3z M14 4h7v4h-7z M3 15h7v5H3z M14 12h7v8h-7z",
  cal: "M3 6q0-2 2-2h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2z M3 10h18 M8 2v4 M16 2v4 M7 14h2 M12 14h2 M7 17h2",
  people:
    "M5 20V5q0-1 1-1h12q1 0 1 1v15M3 20h18M9 8h1m4 0h1m-6 4h1m4 0h1m-5 8v-4h4v4",
  chart: "M3 19V5 M3 19h18 M7 14l4-5 4 3 6-7",
  flask: "M4 20V4m16 0v16M4 7h3c5 0 5 10 10 10h3M4 17h3q2 0 3-2m4-6q1-2 3-2h3",
  target: "M4 19V12M10 19V7M16 19v-4M14 7l2 2 5-6",
  sliders:
    "M3 6h8m4 0h6M3 12h3m4 0h11M3 18h11m4 0h3 M15 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  clock: "M4 9a8.5 8.5 0 1 1 1 9M4 4v5h5M12 7v5l3 2",
});

const $ = (sel) => document.querySelector(sel),
  all = (sel) => Array.from(document.querySelectorAll(sel));
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const fm = (n) =>
  n == null ? "—" : n.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const sign = (n) => (n > 0 ? "+" : "") + fm(n),
  sum = (xs) => xs.reduce((a, b) => a + b, 0);
const i = (k, s = 17) => icon(k, s).replace("1.8", "1.65"),
  dd = i("down", 14),
  v = '<span class="divider"></span>';
const cmd = (id, text, k = "", cls = "", title = "") =>
  '<button type="button" class="b ' +
  cls +
  '" data-do="' +
  esc(id) +
  '" ' +
  (title ? 'title="' + esc(title) + '" aria-label="' + esc(title) + '"' : "") +
  ">" +
  (k ? i(k) : "") +
  text +
  "</button>";
const tabs = (id, ls, current, style = "tabs") =>
  '<div class="' +
  style +
  '">' +
  ls
    .map((s, k) =>
      cmd(id + ":" + k, s, "", "tab " + (current === k ? "on" : "")),
    )
    .join("") +
  "</div>";
const star = (filled) =>
  '<span class="' +
  (filled ? "star" : "muted") +
  '">' +
  i("star").replace(
    'fill="none"',
    filled ? 'fill="currentColor"' : 'fill="none"',
  ) +
  "</span>";
const select = (id, options, value) =>
  '<select aria-label="' +
  esc(id) +
  '" id="' +
  id +
  '">' +
  options
    .map(
      ([k, t]) =>
        '<option value="' +
        esc(k) +
        '" ' +
        (String(value) === String(k) ? "selected" : "") +
        ">" +
        esc(t) +
        "</option>",
    )
    .join("") +
  "</select>";
const date = (d, style = { day: "numeric", month: "short" }) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("ru-RU", {
    ...style,
    timeZone: "UTC",
  });
const note = (t) => '<p class="hint">' + t + "</p>";
const line = (name, color, dash = false) =>
  '<span class="litem"><span class="line" style="border-color:' +
  color +
  ";border-top-style:" +
  (dash ? "dashed" : "solid") +
  '"></span>' +
  name +
  "</span>";
const table = (header, rows) =>
  '<div class="scroll"><table><thead><tr>' +
  header.map((x) => "<th>" + x + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map((r) => "<tr>" + r.map((x) => "<td>" + x + "</td>").join("") + "</tr>")
    .join("") +
  "</tbody></table></div>";
const fmtDate = () => new Date().toLocaleString("ru-RU");
function csv(rows) {
  const data = rows
    .map((row) =>
      row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(";"),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + data], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "review.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
