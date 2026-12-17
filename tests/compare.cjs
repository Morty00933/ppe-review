const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { sample, compare } = require("../site/compare.js");

test("The browser and Python agree on every score, including abstentions", () => {
  const data = sample();
  const { scores, frames } = compare(data);
  assert.equal(scores.length,4);
  assert.equal(frames.length,32);
  for (const field of ["predicted","candidate"]) {
    const input = JSON.stringify(data.map(({frame,actual,...row}) => ({frame,actual,predicted:row[field]})));
    const ref = JSON.parse(execFileSync("python",["-B","-c",
      "from evaluate import evaluate; import json,sys; print(json.dumps(evaluate(json.load(sys.stdin))))"], {input}));
    for (const result of scores.filter(s=>s.field===field)) {
      for (const [k,v] of Object.entries(ref[result.key])) assert.equal(result[k],v);
    }
  }
  assert.ok(frames.some(x=>x.frame==="04" && x.field==="predicted" && x.result==="fp"));
  assert.ok(frames.some(x=>x.frame==="05" && x.field==="candidate" && x.result==="fp"));
  assert.ok(frames.some(x=>x.frame==="06" && x.field==="candidate" && x.result==="fn"));
});
test("Missing annotation produces undefined metrics, not perfect scores", () => {
  const {scores} = compare([sample()[2]]);
  for (const row of scores.filter(s=>s.key==="mask")) {
    assert.equal(row.n,0);
    for (const k of ["accuracy","precision","recall","coverage","f1"]) assert.equal(row[k],null);
  }
});
test("Both predictions required, frame identifiers unique, status pairs consistent", () => {
  const example = sample()[0];
  for (const bad of [[], [example,example], [null], [{...example,candidate:undefined}],
    [{...example,frame:" "}], [{...example,actual:{mask:"covered",hairnet:"lowered"}}],
    [{...example,predicted:{mask:"no_person",hairnet:"covered"}}]])
    assert.throws(()=>compare(bad));
});
