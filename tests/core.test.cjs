const assert=require("node:assert/strict");const {analyze,render,parseCSV,csvOut}=require("../core.cjs");const fixture=require("../examples/fixture.json"),variant=require("../examples/variant.json");
const test=require("node:test");
test("domain oracle",()=>{
const r=analyze(fixture);assert.equal(r.summary.valid,2);assert.equal(r.details.rows[0][2],"clear, bright");assert.equal(r.details.rows[1][2],"two\nlines");
assert.equal(analyze(variant).details.rows[0][2],"'=1+1");assert.equal(analyze(variant,"raw").details.rows[0][2],"=1+1");
assert.equal(analyze({...variant,skip_invalid:false}).artifact,null);assert.throws(()=>parseCSV('"no'));
assert.deepEqual(parseCSV(csvOut([["a,b",'a"b',""]])) , [["a,b",'a"b',""]]);
});
test("both examples and deterministic output",()=>{for(const data of [fixture,variant]){const a=analyze(data,"safe");assert.deepEqual(a,analyze(data,"safe"));assert.equal(a.schema_version,1);assert.doesNotThrow(()=>JSON.stringify(a));assert.equal(typeof render(a),"string");}});
test("invalid input",()=>{assert.throws(()=>analyze({},"safe"));});
