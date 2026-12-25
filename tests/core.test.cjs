const assert = require("node:assert/strict");
const { analyze, render, parseCSV, csvOut } = require("../core.cjs");
const fixture = require("../examples/fixture.json"),
  variant = require("../examples/variant.json");
const test = require("node:test");
test("domain oracle", () => {
  const r = analyze(fixture);
  assert.equal(r.summary.valid, 2);
  assert.equal(r.details.rows[0][2], "clear, bright");
  assert.equal(r.details.rows[1][2], "two\nlines");
  assert.equal(analyze(variant).details.rows[0][2], "'=1+1");
  assert.equal(analyze(variant, "raw").details.rows[0][2], "=1+1");
  assert.equal(analyze({ ...variant, skip_invalid: false }).artifact, null);
  assert.throws(() => parseCSV('"no'));
  assert.deepEqual(parseCSV(csvOut([["a,b", 'a"b', ""]])), [["a,b", 'a"b', ""]]);
});
test("both examples and deterministic output", () => {
  for (const data of [fixture, variant]) {
    const a = analyze(data, "safe");
    assert.deepEqual(a, analyze(data, "safe"));
    assert.equal(a.schema_version, 1);
    assert.doesNotThrow(() => JSON.stringify(a));
    assert.equal(typeof render(a), "string");
  }
});
test("invalid input", () => {
  assert.throws(() => analyze({}, "safe"));
});

test("spreadsheet-safe escaping cannot create duplicate exported headers", () => {
  const data = {
    csv: "a,b\n1,2",
    skip_invalid: false,
    mappings: [
      { source: "a", target: "=key", type: "text" },
      { source: "b", target: "'=key", type: "text" },
    ],
  };
  assert.throws(() => analyze(data), /headers collide/);
  assert.deepEqual(analyze(data, "raw").details.headers, ["=key", "'=key"]);
});
test("integer conversion accepts exact decimal/exponent spellings but rejects rounded fractions", () => {
  const data = {
    csv: "a\n1.20e1\n-2.00\n1.0000000000000001\n9007199254740990.1\n1e-999\n0e999\n9007199254740991\n9007199254740992",
    skip_invalid: true,
    mappings: [{ source: "a", target: "value", type: "integer" }],
  };
  const r = analyze(data);
  assert.deepEqual(r.details.rows, [[12], [-2], [0], [9007199254740991]]);
  assert.deepEqual(
    r.details.errors.map((e) => e.record),
    [4, 5, 6, 9],
  );
});
test("safe export guards formula-like cells and leading line breaks", () => {
  const data = {
    csv: 'a\n"\nordinary text"\n"\t=1+1"\n"-1"',
    skip_invalid: false,
    mappings: [{ source: "a", target: "a", type: "text" }],
  };
  assert.deepEqual(analyze(data).details.rows, [["'\nordinary text"], ["'\t=1+1"], ["'-1"]]);
  assert.deepEqual(analyze(data, "raw").details.rows, [["\nordinary text"], ["\t=1+1"], ["-1"]]);
});
