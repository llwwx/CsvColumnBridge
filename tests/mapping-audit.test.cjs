"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, auditMappings, renderAudit } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");
test("side report is reproducible, serializable and leaves the input unchanged", () => {
  for (const d of [fixture, variant]) {
    const copy = structuredClone(d);
    const x = auditMappings(d, config.default);
    assert.deepEqual(d, copy);
    assert.deepEqual(x, JSON.parse(JSON.stringify(x)));
    assert.deepEqual(x, auditMappings(copy, config.default));
    assert.doesNotMatch(renderAudit(x), /\b(?:undefined|NaN|Infinity)\b/);
  }
  assert.throws(() => auditMappings(null));
});

test("audit sees multiple bad cells on one row and keeps the first diagnostic", () => {
  const d = {
    csv: "x,y,z,unused\nerr,bad,=A1,yes\n1,2,ok,no\nshort",
    skip_invalid: false,
    mappings: [
      { source: "x", target: "xx", type: "number" },
      { source: "y", target: "yy", type: "integer" },
      { source: "z", target: "zz", type: "text" },
    ],
  };
  const a = auditMappings(d);
  assert.deepEqual(a.unmapped, ["unused"]);
  assert.equal(a.width_errors, 1);
  assert.deepEqual(
    a.columns.map((c) => [c.invalid, c.first_invalid, c.escaped]),
    [
      [1, 2, 0],
      [1, 2, 0],
      [0, null, 1],
    ],
  );
  assert.equal(analyze(d).artifact, null);
  assert.deepEqual(analyze(d).details.errors, [
    { record: 2, reason: "Invalid number: x" },
    { record: 4, reason: "Column count" },
  ]);
});
test("multiline quoted fields count once and escaping obeys the policy", () => {
  const d = { ...fixture, csv: 'sample,score,remark\nx,1,"two\nlines"\ny,1e999,=1' };
  assert.equal(auditMappings(d).columns[1].first_invalid, 3);
  assert.equal(auditMappings(d).columns[2].escaped, 1);
  assert.equal(auditMappings(d, "raw").columns[2].escaped, 0);
  assert.throws(() => auditMappings({ ...d, mappings: Array(1) }));
  assert.throws(() => auditMappings({ ...d, mappings: [null] }));
});
test("a repeated source is audited for each destination type", () => {
  const d = {
    csv: "a\n1.5",
    mappings: [
      { source: "a", type: "number", target: "n" },
      { source: "a", type: "integer", target: "i" },
    ],
    skip_invalid: true,
  };
  assert.deepEqual(
    auditMappings(d).columns.map((c) => c.invalid),
    [0, 1],
  );
  assert.equal(analyze(d).summary.invalid, 1);
});

test("documented diagnostic matches the complete standalone export", () => {
  const expected = require("../examples/mapping-audit.json");
  assert.deepEqual(auditMappings(variant, config.default), expected);
});
