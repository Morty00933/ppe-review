// Запускаем обработчик кадров без камеры и без локальной модели.
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const sandbox = { crypto: { randomUUID }, stamp: String, fmtDate: () => "demo" };
vm.runInNewContext(readFileSync("site/analysis.js", "utf8"), sandbox);
const run = { items: [], previous: {}, empty: 0, unclear: 0, step: 3 };
function frame(at, mask, hairnet) {
  sandbox.collect(run, { mask, hairnet, model: "test" }, at);
}
frame(0, "missing", "covered");
frame(3, "lowered", "missing");
frame(6, "covered", "missing");
frame(9, "unclear", "covered");
frame(12, "missing", "covered");
frame(15, "no_person", "no_person");
frame(18, "missing", "covered");
assert.deepEqual(run.items.map(e => [e.kind, e.at, e.end]), [
  ["Маска", 0, 3], ["Шапочка", 3, 6], ["Маска", 12, 12], ["Маска", 18, 18],
]);
assert.equal(run.empty, 1);
assert.equal(run.unclear, 1);
const {execFileSync} = require("node:child_process");
const demo = sandbox.episodeExample();
const expected = JSON.parse(execFileSync("python",["-B","-c",
  "from evaluate import episodes; import json,sys; print(json.dumps(episodes(json.load(sys.stdin),3)))"],
  {input:JSON.stringify(demo.frames)}));
assert.deepEqual(Array.from(demo.items,e=>[e.kind,e.at,e.end]),expected);
assert.deepEqual(expected,run.items.map(e=>[e.kind,e.at,e.end]));
assert.throws(()=>frame(21,"missing","no_person"));
assert.throws(()=>frame(21,"bad","covered"));
assert.equal(run.items.length,4);
console.log("7 frames, 4 episodes. Gaps and equipment types stay separate.");
