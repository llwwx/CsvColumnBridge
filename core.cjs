"use strict";
const need = (condition, message) => {
  if (!condition) throw Error(message);
};
const finite = (x) => typeof x === "number" && Number.isFinite(x);
const str = (x) => typeof x === "string" && x.trim().length > 0;
const esc = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const result = (summary, details, artifact = null) => ({
  schema_version: 1,
  summary,
  details,
  artifact,
});
function table(headers, rows, heat = null) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + esc(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r, i) =>
          "<tr>" +
          r
            .map(
              (v, j) =>
                "<td" +
                (heat && heat[i]?.[j] !== null
                  ? ' style="background:rgba(71,202,180,' +
                    Math.max(0, Math.min(0.75, heat[i][j] * 0.75)) +
                    ')"'
                  : "") +
                ">" +
                esc(v === null ? "—" : v) +
                "</td>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}

function parseCSV(s) {
  need(typeof s === "string" && s.length <= 2000000, "CSV size");
  s = s.replace(/^\uFEFF/, "");
  let rr = [],
    row = [],
    v = "",
    q = false,
    closed = false;
  function field() {
    row.push(v);
    v = "";
    closed = false;
  }
  function line() {
    field();
    rr.push(row);
    row = [];
  }
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          v += '"';
          i++;
        } else {
          q = false;
          closed = true;
        }
      } else v += c;
      continue;
    }
    if (c === ",") {
      field();
      continue;
    }
    if (c === "\r" || c === "\n") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      line();
      continue;
    }
    need(!closed, "Unexpected character after quote");
    if (c === '"') {
      need(v === "", "Unexpected quote");
      q = true;
    } else v += c;
  }
  need(!q, "Unclosed quoted field");
  if (v !== "" || row.length || closed) line();
  return rr;
}
function csvOut(rows) {
  return (
    rows
      .map((r) => r.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","))
      .join("\r\n") + "\r\n"
  );
}
// Test the decimal spelling, not only its rounded IEEE-754 value.
function exactInteger(text, n) {
  const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text);
  if (!m || !Number.isSafeInteger(n)) return false;
  const fraction = m[3] ?? "",
    digits = (m[2] + fraction).replace(/^0+/, "");
  if (!digits) return true;
  const shift = Number(m[4] ?? 0) - fraction.length;
  if (!Number.isSafeInteger(shift) || shift > 16 || shift < -digits.length) return false;
  let whole = digits;
  if (shift < 0) {
    const tail = digits.slice(shift);
    if (!/^0+$/.test(tail)) return false;
    whole = digits.slice(0, shift) || "0";
  } else whole = digits + "0".repeat(shift);
  return whole.length <= 16 && BigInt((m[1] === "-" ? "-" : "") + whole) === BigInt(n);
}
function convert(d, mode = "safe") {
  need(d && typeof d === "object", "Expected CSV and mappings");
  const rr = parseCSV(d.csv);
  need(
    rr.length > 0 &&
      rr.length <= 50001 &&
      ["safe", "raw"].includes(mode) &&
      typeof d.skip_invalid === "boolean",
    "Invalid policy or CSV rows",
  );
  const h = rr.shift(),
    maps = d.mappings,
    headerNames = new Set(h);
  need(
    h.every(str) &&
      headerNames.size === h.length &&
      Array.isArray(maps) &&
      maps.length > 0 &&
      Array.from(maps, (m, i) => m != null && Object.hasOwn(maps, i)).every(Boolean) &&
      maps.every(
        (m) =>
          headerNames.has(m.source) &&
          str(m.target) &&
          ["text", "integer", "number"].includes(m.type),
      ) &&
      new Set(maps.map((m) => m.target)).size === maps.length,
    "Invalid headers/mapping",
  );
  const output = [],
    errors = [];
  const protect = (v) => (mode === "safe" && /^\s*[=+@-]|^[\t\r\n]/.test(v) ? "'" + v : v);
  const headers = maps.map((m) => protect(m.target));
  need(
    new Set(headers).size === headers.length,
    "Target headers collide after spreadsheet-safe escaping; rename a target or use raw mode",
  );
  const indices = new Map(h.map((name, i) => [name, i]));
  const sourceIndices = maps.map((m) => indices.get(m.source));
  const used = new Set(sourceIndices);
  const audit = {
    unmapped: h.filter((_, i) => !used.has(i)),
    width_errors: 0,
    columns: maps.map((m, j) => ({
      source: m.source,
      target: headers[j],
      invalid: 0,
      first_invalid: null,
      escaped: 0,
    })),
  };
  for (let i = 0; i < rr.length; i++) {
    const r = rr[i];
    if (r.length !== h.length) {
      audit.width_errors++;
      errors.push({ record: i + 2, reason: "Column count" });
      continue;
    }
    // Keep the legacy first error per row but audit every mapped cell.
    const row = [];
    let reason = null;
    for (const [j, m] of maps.entries()) {
      const raw = r[sourceIndices[j]];
      const column = audit.columns[j];
      if (m.type === "text") {
        const value = protect(raw);
        if (value !== raw) column.escaped++;
        row.push(value);
        continue;
      }
      const text = raw.trim();
      const number = Number(text);
      const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text);
      if (!decimal || !finite(number) || (m.type === "integer" && !exactInteger(text, number))) {
        column.invalid++;
        column.first_invalid ??= i + 2;
        reason ??= decimal ? "Invalid numeric value" : "Invalid number: " + m.source;
      } else row.push(number);
    }
    if (reason) errors.push({ record: i + 2, reason });
    else output.push(row);
  }
  const canExport = d.skip_invalid || !errors.length;
  const report = result(
    { records: rr.length, valid: output.length, invalid: errors.length, export_ready: canExport },
    { headers, rows: output, errors },
    canExport
      ? { name: "mapped.csv", type: "text/csv", content: csvOut([headers, ...output]) }
      : null,
  );
  return { report, audit };
}
function analyze(data, mode) {
  return convert(data, mode).report;
}
function render(r) {
  return (
    table(r.details.headers, r.details.rows.slice(0, 30)) +
    table(
      ["Record", "Validation error"],
      r.details.errors.slice(0, 30).map((x) => [x.record, x.reason]),
    )
  );
}

function auditMappings(d, mode) {
  return convert(d, mode).audit;
}
function renderAudit(a) {
  const invalid = a.columns.reduce((n, c) => n + c.invalid, 0);
  const escaped = a.columns.reduce((n, c) => n + c.escaped, 0);
  return (
    '<div class="insight"><strong>' +
    invalid +
    "</strong> invalid cells · " +
    a.width_errors +
    " malformed rows" +
    '<span class="accent">' +
    escaped +
    " text escapes</span></div>" +
    table(
      ["Source", "Export header", "Invalid", "First record", "Escaped"],
      a.columns
        .slice(0, 40)
        .map((c) => [c.source, c.target, c.invalid, c.first_invalid, c.escaped]),
    ) +
    '<p class="helper">' +
    (a.columns.length > 40 ? "First 40 columns shown. " : "") +
    (a.unmapped.length
      ? "Unused input headers · " +
        esc(a.unmapped.slice(0, 20).join(", ")) +
        (a.unmapped.length > 20 ? "…" : "")
      : "Every input column is mapped.") +
    "</p>"
  );
}

if (typeof module !== "undefined")
  module.exports = { analyze, render, auditMappings, renderAudit, parseCSV, csvOut };
