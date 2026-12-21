<div align="center">

<h1>CsvColumnBridge</h1>

<p><strong>Map messy CSV exports to a verified schema</strong></p>

<p>Explicit types · local validation · spreadsheet-aware output</p>

<p>
  <a href="https://github.com/llwwx/CsvColumnBridge/actions/workflows/ci.yml"><img src="https://github.com/llwwx/CsvColumnBridge/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22+ for development"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-0BSD-475569?style=flat-square" alt="0BSD license"></a>
  <img src="https://img.shields.io/badge/offline-local%20first-0D9488?style=flat-square" alt="Offline, local first">
</p>

<p><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a> · <a href="https://github.com/llwwx/CsvColumnBridge/archive/refs/heads/main.zip">Download ZIP</a> · <a href="examples/">Examples</a> · <a href="tests/">Tests</a></p>

<img src="assets/demo.png" alt="Map messy CSV exports to a verified schema" width="900">

</div>

## Stop broken CSV exports before they reach the next tool

A CSV export may look normal but contain quoted commas, multiline cells, mislabeled columns or numeric fields that silently round. Changing a schema by hand makes such errors difficult to reproduce. CsvColumnBridge makes the transformation explicit and records which inputs were rejected.

| Capability | What you get |
|---|---|
| Explicit schema | Column selection, renaming and ordering via source → target mappings |
| Typed conversion | Text, finite numbers and exact safe integers |
| Validation | Invalid record numbers and concrete error reasons |
| Export policy | Block export on any invalid record or export only valid records |
| Local files | CSV artifact and JSON report; no upload, account or runtime dependency |

## Run in under a minute

1. [Download the repository ZIP](https://github.com/llwwx/CsvColumnBridge/archive/refs/heads/main.zip) and extract it.
2. Open the extracted `index.html` in a modern browser. GitHub's file preview is source code, not the executable app.
3. Choose a fixture, paste CSV in the raw CSV editor and click **Use CSV text**, or open a JSON input file. Edit the mapping and click **Analyze**.
4. Save **Download artifact** for the mapped CSV, and **Download report** for validation evidence.

No Node.js, server, API key or GPU is needed to run the browser app. Node.js 22+ is required only for development and programmatic use.

## Reproducible example

Use [the clean fixture](examples/fixture.json) or paste this mapping and input into the JSON editor:

```json
{
  "csv": "sample,score,remark\na,0.91,\"clear, bright\"\nb,0.72,\"two\nlines\"",
  "mappings": [
    {"source": "sample", "target": "id", "type": "text"},
    {"source": "score", "target": "confidence", "type": "number"},
    {"source": "remark", "target": "note", "type": "text"}
  ],
  "skip_invalid": false
}
```

The local analyzer produces `id, confidence, note` with **2 valid records** and preserves the comma and newline in quoted text. The [flagged fixture](examples/variant.json) demonstrates a nonnumeric score and formula-like text:

| Fixture | Valid / total | Invalid | Export |
|---|---:|---:|---|
| Clean | 2 / 2 | 0 | Ready |
| Flagged (skip invalid) | 1 / 2 | 1 | Ready; valid records only |
| Flagged (block invalid) | 1 / 2 | 1 | Blocked |

These are outputs from the bundled synthetic examples, not throughput benchmarks.

## Input contract and safe export

- `csv`: comma-delimited text using CRLF/LF, RFC-style doubled double quotes and nonempty unique headers.
- `mappings`: ordered objects with `source`, `target`, and `type` (`text`, `number`, `integer`). Target names must be unique.
- `skip_invalid`: boolean. A malformed entire CSV or invalid mapping is rejected; individual bad rows are reported with logical record numbers, starting at 2 after the header.
- Spreadsheet-safe mode prefixes formula-like text and leading control line breaks with an apostrophe; it also rejects collisions between target headers after escaping. Raw mode preserves text and is intended for machine processing, not untrusted spreadsheet imports.
- Integer mappings accept exact decimal safe integers, including exact exponent notation; fractions rounded to integers are rejected. Number mappings use JavaScript floating-point semantics, not arbitrary precision.

Quoted CSV remains CSV, not an Excel workbook. The tool does not infer data types or evaluate formulas. Spreadsheet-safe export is a precaution and not a guarantee for every importer.

## Use from Node.js

From the extracted repository directory:

```bash
node -e "const {analyze}=require('./core.cjs'); console.log(analyze(require('./examples/fixture.json')).summary)"
```

The API `analyze(input, mode = "safe")` returns `schema_version`, `summary`, `details` and `artifact` (null when export is blocked), including the artifact's name, MIME type and content.

## Validation and contributions

```bash
npm test
npm run build
npm pack --dry-run
```

The shipped HTML inlines `core.cjs` and UI source; rebuild after source changes. Tests cover quoting, policy, exact integers, formula-like cells, duplicate escaped headers and deterministic results. [CI](.github/workflows/ci.yml) tests Node.js 22 and 24 on Linux, Windows and macOS, verifies the generated HTML, and checks packaging.

Report a minimal reproducible CSV and mapping via [Issues](https://github.com/llwwx/CsvColumnBridge/issues). Synthetic examples or redacted inputs are preferred. See [CONTRIBUTING.md](CONTRIBUTING.md), [CHANGELOG.md](CHANGELOG.md), and [0BSD license](LICENSE).
