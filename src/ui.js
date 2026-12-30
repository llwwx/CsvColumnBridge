"use strict";
const $ = (id) => document.getElementById(id);
const field = $("input"),
  state = $("status"),
  metrics = $("metrics"),
  chart = $("chart"),
  output = $("output"),
  option = $("option");
let last = null;
let revision = 0;
let pendingRaw = false;

function val() {
  return option.type === "range" ? Number(option.value) : option.value;
}
function clearResults(message, invalid = false) {
  revision++;
  last = null;
  for (const key of ["download", "artifact", "exportExtra"]) $(key).disabled = true;
  for (const el of [metrics, chart, output, $("diagnostic")]) el.replaceChildren();
  $("overview").replaceChildren();
  $("resultBlock").hidden = true;
  state.textContent = message;
  state.className = invalid ? "status error" : "status";
}
function card(key, value) {
  const label = document.createElement("small");
  const labels = {};
  label.textContent = labels[key] ?? key.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
  const text = document.createElement("b");
  const rate = [].includes(key);
  if (typeof value !== "number")
    text.textContent =
      value === null ? "—" : typeof value === "boolean" ? (value ? "Yes" : "No") : String(value);
  else {
    text.title = String(value);
    text.textContent = rate ? Number((value * 100).toFixed(2)) + "%" : Number(value.toPrecision(6));
    if (text.textContent.length > 9) text.textContent = value.toExponential(3);
  }
  const node = document.createElement("div");
  node.className = "card";
  if (!text.title) text.title = text.textContent;
  node.append(label, text);
  return node;
}
function run() {
  clearResults("Analyzing…");
  if (option.type === "range") $("value").textContent = String(val());
  try {
    const data = JSON.parse(field.value);
    const { report: r, audit: extra } = convert(data, val());
    metrics.replaceChildren(...Object.entries(r.summary).map(([key, value]) => card(key, value)));
    chart.innerHTML = render(r);
    if (!r.details.errors.length) {
      const cell = chart.querySelector(".scroll:last-child table")?.insertRow().insertCell();
      if (cell) {
        cell.colSpan = 2;
        cell.textContent = "No rejected records";
      }
    }
    $("diagnostic").innerHTML = renderAudit(extra);
    output.textContent = JSON.stringify(r, null, 2);
    drawOverview(data, r, extra);
    $("resultBlock").hidden = false;
    pendingRaw = false;
    $("rawcsv").value = data.csv;
    last = { report: r, extra };
    $("download").disabled = false;
    $("artifact").disabled = !r.artifact;
    $("exportExtra").disabled = false;
    state.textContent = "Ready · computed locally";
  } catch (error) {
    clearResults("Invalid input · " + error.message, true);
  }
}
function setSample(data, id) {
  field.value = JSON.stringify(data, null, 2);
  for (const key of ["fixture", "variant"]) $(key).setAttribute("aria-pressed", String(id === key));
  run();
}
function edited(message) {
  clearResults(message);
  for (const key of ["fixture", "variant"]) $(key).setAttribute("aria-pressed", "false");
}
function save(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("run").onclick = run;
$("fixture").onclick = () => setSample(samples.fixture, "fixture");
$("variant").onclick = () => setSample(samples.variant, "variant");
option.addEventListener("input", () => {
  if (!pendingRaw) run();
});
field.addEventListener("input", () => {
  pendingRaw = false;
  edited("Edited · run analysis");
});
$("download").onclick = () =>
  last && save("report.json", "application/json", JSON.stringify(last.report, null, 2));
$("exportExtra").onclick = () =>
  last && save("mapping-audit.json", "application/json", JSON.stringify(last.extra, null, 2));
$("artifact").onclick = () => {
  const artifact = last?.report.artifact;
  if (artifact) save(artifact.name, artifact.type, artifact.content);
};
$("file").addEventListener("change", async () => {
  const file = $("file").files[0];
  if (!file) return;
  // Let the same file be selected again after an edit or rejection.
  $("file").value = "";
  edited("Reading file…");
  const id = revision;
  try {
    need(file.size <= 3000000, "File exceeds 3 MB");
    const bytes = await file.arrayBuffer();
    if (id !== revision) return;
    field.value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    run();
  } catch (error) {
    if (id === revision) clearResults("File rejected · " + error.message, true);
  }
});

$("rawcsv").addEventListener("input", () => {
  pendingRaw = true;
  edited("CSV edited · apply raw CSV");
});
$("applyRaw").onclick = () => {
  try {
    const data = JSON.parse(field.value);
    data.csv = $("rawcsv").value;
    setSample(data);
  } catch {
    clearResults("Invalid JSON mapping", true);
  }
};
$("run").onclick = () => (pendingRaw ? $("applyRaw").click() : run());

// Build the overview from the same analysis that drives the downloadable report.
// Insert source values as text, even when a label happens to contain markup.
function drawOverview(data, report, extra) {
  const target = $("overview");
  target.replaceChildren();
  const { details, summary } = report;
  function item(parent, tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = String(text);
    parent.append(el);
    return el;
  }
  const heading = item(target, "div", "viewhead");
  function caption(name, note) {
    item(heading, "h3", "", name);
    item(heading, "span", "viewnote", note);
  }

  const cols = extra.columns;
  caption("Source to destination", cols.length > 6 ? "First 6 columns" : cols.length + " mapped");
  const routes = item(target, "div", "routes");
  for (const [i, c] of cols.slice(0, 6).entries()) {
    const row = item(routes, "div", "route");
    item(row, "span", "keycap", c.source);
    const line = item(row, "span", "bridge");
    item(line, "span", "", data.mappings[i].type);
    item(row, "span", "keycap dest", c.target);
    const flag = c.invalid
      ? "Rejected · " + c.invalid
      : c.escaped
        ? "Escaped · " + c.escaped
        : "Mapped";
    item(row, "span", "chip " + (c.invalid ? "alert" : c.escaped ? "special" : ""), flag);
  }
}

$("openFile").addEventListener("click", () => $("file").click());
window.analyze = analyze;
setSample(samples.fixture, "fixture");
