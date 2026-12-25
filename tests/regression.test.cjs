"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");

test("the default browser control reproduces the complete published example", () => {
  const expected = require("../examples/fixture.report.json");
  const snapshot = structuredClone(fixture);
  assert.deepEqual(analyze(fixture, config.default), expected);
  assert.deepEqual(fixture, snapshot);
  assert.doesNotMatch(render(expected), /\b(?:NaN|Infinity|undefined)\b/);
  for (const data of [fixture, variant]) {
    for (const arg of config.options?.map(([v]) => v) ?? [config.min, config.default, config.max]) {
      const r = analyze(data, arg);
      assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
      assert.equal(render(r), render(analyze(data, arg)));
    }
  }
});
test("a non-object root or missing required field cannot produce a report", () => {
  for (const d of [null, false, 0, [], "text"]) assert.throws(() => analyze(d));
  for (const field of Object.keys(fixture)) {
    const data = structuredClone(fixture);
    delete data[field];
    assert.throws(() => analyze(data), field);
  }
});

test("quoted fields round trip, including CRLF, doubled quotes, BOM and empty strings", () => {
  const { parseCSV, csvOut } = require("../core.cjs");
  const rows = [
    ["a", "b", "c"],
    ["α", "a\r\nb", ""],
    ['a"b', ",", "line\nend"],
  ];
  assert.deepEqual(parseCSV("\uFEFF" + csvOut(rows)), rows);
  assert.deepEqual(parseCSV("a,b\r1,"), [
    ["a", "b"],
    ["1", ""],
  ]);
  assert.deepEqual(parseCSV('""'), [[""]]);
  for (const text of ['"unfinished', 'a"b', '"a"b']) assert.throws(() => parseCSV(text));
  assert.throws(() => parseCSV("x".repeat(2000001)), /CSV size/);
});

test("record numbers, row counts, invalid mappings and rejected export", () => {
  const data = {
    csv: 'n,label\n1,"a\nb"\n42\nbad,c\n1e999,huge\n-1.5,d',
    skip_invalid: false,
    mappings: [{ source: "n", target: "n", type: "number" }],
  };
  const r = analyze(data);
  assert.equal(r.artifact, null);
  assert.deepEqual(r.details.rows, [[1], [-1.5]]);
  assert.deepEqual(
    r.details.errors.map((e) => e.record),
    [3, 4, 5],
  );
  assert.equal(
    analyze({ ...data, skip_invalid: true }).artifact.content,
    '"n"\r\n"1"\r\n"-1.5"\r\n',
  );
  for (const csv of ["", "a,a", "q,n,n", "n, ", "n\n" + "1\n".repeat(50001)])
    assert.throws(() => analyze({ ...data, csv }));
  for (const mappings of [
    [],
    [...data.mappings, ...data.mappings],
    [{ ...data.mappings[0], type: "float" }],
  ])
    assert.throws(() => analyze({ ...data, mappings }));
  assert.throws(() => analyze({ ...data, skip_invalid: 1 }));
  assert.throws(() => analyze(data, "unknown"));
  assert.match(
    render(analyze({ ...fixture, csv: "sample,score,remark\nx,1,<tag>" })),
    /&lt;tag&gt;/,
  );
});
