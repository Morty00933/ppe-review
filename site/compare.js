"use strict";

const frameReview = (() => {
  const labels = {
    mask: ["covered", "lowered", "missing", "unclear", "no_person"],
    hairnet: ["covered", "missing", "unclear", "no_person"],
  };
  const names = {mask:"Маска", hairnet:"Шапочка"};
  const statuses = {covered:"Надето", missing:"Нет СИЗ", lowered:"Спущена", unclear:"Неясно", no_person:"Нет человека"};
  const outcomes = {tp:"Нарушение", fp:"Ложная тревога", fn:"Пропуск", tn:"Нет тревоги", skipped:"Нет разметки"};
  const methods = {predicted:"A", candidate:"B"};

  function sample() {
    const pair = (mask, hairnet = "covered") => ({mask, hairnet});
    return [
      ["01", pair("lowered"), pair("missing"), pair("lowered")],
      ["02", pair("covered","missing"), pair("covered","unclear"), pair("covered","missing")],
      ["03", pair("unclear"), pair("covered"), pair("missing")],
      ["04", pair("covered"), pair("lowered"), pair("covered")],
      ["05", pair("no_person","no_person"), pair("no_person","no_person"), pair("missing")],
      ["06", pair("missing","missing"), pair("missing","missing"), pair("unclear","missing")],
      ["07", pair("covered"), pair("covered","missing"), pair("covered")],
      ["08", pair("missing"), pair("covered"), pair("missing","missing")],
    ].map(([frame, actual, predicted, candidate]) => ({frame, actual, predicted, candidate}));
  }

  function compare(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 5000)
      throw Error("Нужен список от 1 до 5 000 кадров.");
    const seen = new Set();
    rows.forEach((row, i) => {
      const prefix = "Строка " + (i + 1) + ". ";
      const id = row?.frame;
      if (typeof id !== "string" || !id.trim() || id.length > 128 || seen.has(id.trim()))
        throw Error(prefix + "Укажи уникальный текстовый frame до 128 символов.");
      seen.add(id.trim());
      for (const field of ["actual", "predicted", "candidate"]) {
        const pair = row[field];
        if (!Object.keys(labels).every(key => labels[key].includes(pair?.[key])) ||
            (pair.mask === "no_person") !== (pair.hairnet === "no_person"))
          throw Error(prefix + "Проверь статусы mask и hairnet в " + field + ".");
      }
    });
    const violation = value => value === "missing" || value === "lowered";
    const ratio = (x,y) => y ? x / y : null;
    const scores = [], frames = [];
    for (const key of Object.keys(labels)) {
      for (const field of Object.keys(methods)) {
        const counts = {tp:0, fp:0, fn:0, tn:0, skipped:0, uncertain:0};
        for (const row of rows) {
          const truth = row.actual[key], predicted = row[field][key];
          const result = truth === "unclear" ? "skipped" :
            violation(truth) ? (violation(predicted) ? "tp" : "fn") :
              violation(predicted) ? "fp" : "tn";
          counts[result]++;
          if (predicted === "unclear" && result !== "skipped") counts.uncertain++;
          frames.push({frame:row.frame, key, field, truth, predicted, result});
        }
        const {tp,fp,fn,tn,uncertain,skipped} = counts;
        const n = rows.length-skipped;
        scores.push({key, field, n, ...counts, accuracy:ratio(tp+tn,n), precision:ratio(tp,tp+fp),
          recall:ratio(tp,tp+fn), f1:ratio(2*tp,2*tp+fn+fp), coverage:ratio(n-uncertain,n)});
      }
    }
    return {scores, frames};
  }

  function show() {
    const demo = sample();
    const example = episodeExample();
    const view = $("#view");
    view.innerHTML = '<div class="block"><div class="r flex">' +
      '<label>Загрузить JSON <input type="file" id="compare-file" accept=".json,application/json"></label>' +
      '<button class="b" id="get-example">Скачать пример</button><button class="b" id="reset-example">Вернуть пример</button></div>' +
      note("Один кадр — одна строка. В actual укажи эталон, в predicted и candidate — ответы A и B. Обработка локальная. До 2 МБ.") +
      '<p id="compare-status" role="status"></p><div id="quality-summary"></div></div>' +
      '<section class="block" id="cases"><div class="j flex"><h2>Разбор кадров</h2>' +
      '<div class="r flex"><select aria-label="Что проверяем" id="equipment"><option value="">Все СИЗ</option><option value="mask">Маска</option><option value="hairnet">Шапочка</option></select>' +
      '<select aria-label="Ответ модели" id="answer"><option value="fp">Ложные тревоги</option><option value="fn">Пропуски</option><option value="unclear">Неясные ответы</option><option value="all">Все решения</option></select></div></div>' +
      '<div id="frame-rows"></div><div class="r flex"><button class="b" id="prior-frames">Назад</button><span id="frame-range"></span><button class="b" id="next-frames">Далее</button></div></section>' +
      '<details class="block" id="episodes"><summary>Как ' + example.frames.length + ' кадров превратились в ' +
      example.items.length + ' эпизода</summary>' +
      note("Отдельный синтетический пример с шагом в три секунды. Он не использует видео или загруженную разметку и не попадает в журнал.") +
      table(["Время","Маска","Шапочка"],example.frames.map(([mask,net],i)=>[stamp(i*example.step),statuses[mask],statuses[net]])) +
      '<h2>Что получает оператор</h2>' +
      table(["СИЗ","Первый кадр","Последний кадр"],example.items.map(e=>[e.kind,stamp(e.at),stamp(e.end)])) +
      note("Сигналы по одному виду СИЗ на соседних кадрах объединяются. Неясная маска на 9-й секунде и пустой кадр на 15-й прерывают последовательность. Время последнего кадра не означает, что нарушение закончилось в эту секунду.") +
      '</details>';
    const el = id => view.querySelector("#" + id);
    const file = el("compare-file");
    const percent = n => n == null ? "—" : (n*100).toLocaleString("ru-RU",{maximumFractionDigits:1})+"%";
    let details, offset;
    function page(start) {
      offset = start;
      const key = el("equipment").value, filter = el("answer").value;
      const list = details.filter(d => (!key || key === d.key) && (filter === "all" ||
        (filter === "unclear" ? d.predicted === "unclear" && d.result !== "skipped" : filter === d.result)));
      el("frame-rows").innerHTML = list.length ? table(
        ["Кадр","СИЗ","Вариант","Эталон","Ответ","Оценка"],
        list.slice(start,start+25).map(d => [esc(d.frame), names[d.key], methods[d.field],
          statuses[d.truth], statuses[d.predicted], outcomes[d.result]]),
      ) : note("По этому фильтру кадров нет.");
      el("frame-range").textContent = list.length ? (start+1)+"–"+Math.min(list.length,start+25)+" из "+list.length : "";
      el("prior-frames").disabled = start === 0;
      el("next-frames").disabled = start+25 >= list.length;
    }
    function display(rows, example) {
      const {scores, frames} = compare(rows);
      el("compare-status").textContent = (example ?
        "Синтетический пример. Показатели иллюстрируют метод оценки." :
        "Загружена своя разметка. При выходе из раздела она сбрасывается.") + " Кадров — " + rows.length + ".";
      el("quality-summary").innerHTML = table(
        ["СИЗ","Вариант","Оценено","Accuracy","Precision","Recall","F1","Покрытие","Ложные","Пропуски"],
        scores.map(d => [names[d.key],methods[d.field],d.n,...[d.accuracy,d.precision,d.recall,d.f1,d.coverage].map(percent),d.fp,d.fn]),
      ) + note("Проверяю наличие тревоги по каждому виду СИЗ. Спущенная маска считается нарушением. Если эталон неясен, решение исключается. Неясный ответ модели снижает покрытие и при нарушении считается пропуском. Прочерк означает, что показатель не определён.");
      details = frames;
      el("cases").hidden = false;
      page(0);
    }
    el("answer").onchange = el("equipment").onchange = () => page(0);
    el("prior-frames").onclick = () => page(offset-25);
    el("next-frames").onclick = () => page(offset+25);
    el("get-example").onclick = () => {
      const link = document.createElement("a");
      link.download = "ppe-comparison.json";
      link.href = URL.createObjectURL(new Blob([JSON.stringify(demo,null,2)], {type:"application/json"}));
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    };
    el("reset-example").onclick = () => display(demo,true);
    file.onchange = async () => {
      const selected = file.files[0];
      if (!selected) return;
      file.disabled = el("reset-example").disabled = true;
      el("compare-status").textContent = "Проверяю разметку…";
      el("cases").hidden = true;
      el("quality-summary").replaceChildren();
      el("frame-rows").replaceChildren();
      details = [];
      try {
        if (selected.size > 2 * 1024 * 1024) throw Error("Выбери JSON до 2 МБ.");
        const text = new TextDecoder("utf-8",{fatal:true}).decode(await selected.arrayBuffer());
        if (view.isConnected) display(JSON.parse(text), false);
      } catch (e) {
        el("compare-status").textContent = e instanceof SyntaxError || e instanceof TypeError ?
          "Проверь формат JSON и кодировку UTF-8." : e.message;
      } finally {
        file.disabled = el("reset-example").disabled = false;
        file.value = "";
      }
    };
    display(demo,true);
  }
  return {sample,compare,show};
})();
if (typeof module !== "undefined") module.exports = frameReview;
