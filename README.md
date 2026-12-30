<div align="center">

<img src="assets/banner.svg" width="100%" alt="CsvColumnBridge · Trace each column to its destination.">

**English** · [简体中文](README.zh-CN.md) · [Download ZIP](https://github.com/llwwx/CsvColumnBridge/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/CsvColumnBridge/actions/workflows/ci.yml) · [Issues](https://github.com/llwwx/CsvColumnBridge/issues)

**Map CSV headers to a typed schema, trace rejected rows and export spreadsheet-safe text offline.**

</div>

> **One-minute demo** · [Download and extract the ZIP](https://github.com/llwwx/CsvColumnBridge/archive/refs/heads/main.zip), open [index.html](index.html) and select **Example B · Invalid score**. Everything runs offline.
>
> Before importing a spreadsheet, map `score` to numeric `confidence`. Example A exports both rows, including a quoted line break. In Example B, `no` fails on record **2** and the other row’s `=1+1` receives a leading apostrophe in safe mode.

Supply a comma-separated header and explicit types. The tool does not evaluate formulas. [See the input](examples/variant.json) · [Check the result](examples/mapping-audit.json)

<a href="assets/demo.png"><img src="assets/demo.png" alt="CSV fields sample, score and remark mapped to id, confidence and note." width="100%"></a>

<div align="center">

[Why it helps](#why-it-helps) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Input and output](#input-and-output) · [Limits](#limits) · [Development](#development) · [License](#license)

</div>

## Why it helps

A clean-looking spreadsheet can hide a broken downstream import. Here the source has a free-text note, a decimal score and an identifier that must stay text.

- A comma inside a quoted remark shifts columns if you split on commas.
- A newline inside one cell makes a physical line number misleading.
- Rounding a fractional value can make it look like an integer.

<img src="assets/concept.svg" alt="The invalid score stays in the report even when export is allowed." width="960">

## Quick start

1. [Download and extract the ZIP](https://github.com/llwwx/CsvColumnBridge/archive/refs/heads/main.zip). Open [index.html](index.html) **from the extracted folder**. The single page runs offline without Node.js, an account or a server.
2. Try **Example B**. Record 2 fails conversion. Record 3 remains in `mapped.csv` with its formula-like note prefixed by an apostrophe. Flip `skip_invalid` to `false` and run again to block CSV export. To paste another CSV, click **Use CSV text**.
3. Use **Open JSON** or expand **Advanced JSON input** and edit the JSON, then click **Analyze**. **Download report** saves `report.json`. **Export CSV** saves `mapped.csv` when available.

**Reading the view** · Follow the arrows from a source column to its output type. Switch to **Example B** and compare the rejected score with the note that will be escaped on export.

[Example A](examples/fixture.json) · [Example B](examples/variant.json) · [Browser screenshot](assets/demo.png)

<img src="assets/demo.svg" alt="Node.js · variant.json · Valid records · Example B" width="960">

### Column audit

On **Example B**, click **Save mapping-audit.json** for the [separate diagnostic file](examples/mapping-audit.json). **Download report** still exports the original v1 report.

The audit counts every failed conversion, even in a row with several errors. The legacy report still shows the first reason per row. Counts include rejected rows of the right width. Wrong-width rows are separate. Records start at 2 after the header and quoted line breaks stay within one record. `escaped` counts text cells only, before row rejection.

From the project root with Node.js 22 or newer, check `columns[1].first_invalid` for Example B using `auditMappings`. Expected output is `2`.

```sh
node -p "require('./core.cjs').auditMappings(require('./examples/variant.json')).columns[1].first_invalid"
```

## How it works

The parser reads quoted fields, escaped double quotes and embedded line breaks. A header row is record 1. Conversion errors identify logical records starting at 2. A broken quote or invalid mapping stops the whole analysis.

In `safe` mode, text and headers beginning with a formula marker after optional whitespace, or with a tab or line break, receive a leading apostrophe. If escaping produces duplicate target names, rename a column. `raw` preserves text for machine import.

Example A maps `sample,score,remark` to `id,confidence,note`. Both records pass. The note in the first contains a comma and the second contains a line break.

Run the following from the repository root using Node.js 22 or newer.

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), 'safe').summary)"
```

A small CI check for Example A can use the same analyzer. Save this as `check.cjs` in the repository root and run `node check.cjs`. The condition is specific to this example.

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, 'safe');
console.log(r.summary);
if (r.summary.invalid !== 0 || !r.summary.export_ready) process.exitCode = 1;
```

## Input and output

| Field | Contract |
| --- | --- |
| `csv` | Comma delimiter, unique nonblank headers, CRLF or LF, up to 2,000,000 UTF-16 units and 50,000 data records. |
| `mappings` | Ordered list of `source`, unique `target` and `type`. Choose `text`, finite `number` or exact safe `integer`. |
| `skip_invalid` | Boolean. Set to `true` to export only valid rows. |

**Text output policy** · `safe` · `raw`. The browser starts at `'safe'`. The API default is `'safe'`.

Example A is a complete input object. Pass the control value as the second argument to `analyze`.

```json
{
  "csv": "sample,score,remark\r\na,0.91,\"clear, bright\"\r\nb,0.72,\"two\nlines\"",
  "mappings": [
    {
      "source": "sample",
      "target": "id",
      "type": "text"
    },
    {
      "source": "score",
      "target": "confidence",
      "type": "number"
    },
    {
      "source": "remark",
      "target": "note",
      "type": "text"
    }
  ],
  "skip_invalid": false
}
```

The [expected report](examples/fixture.report.json) uses `schema_version: 1` and contains `summary`, `details` and `artifact`. `details` holds headers, rows and errors. Each preview table shows up to 30 rows. `artifact` contains fully quoted CRLF CSV when export is permitted and `null` otherwise.

## Limits

The parser checks explicit types and never evaluates formulas. Spreadsheet importers differ, so review text before opening an untrusted export. Floating-point numbers can lose precision. Keep long identifiers as text.

The examples are synthetic. Files opened in the browser are limited to 3,000,000 bytes. Data stays in the tab until you save a report. Reports may contain your input values. Use distinct JSON keys and finite numbers. The editor uses JavaScript `JSON.parse` and duplicate keys keep the last value.

## Development

<img src="assets/badges.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) covers Node.js 22 and 24 on Linux, Windows and macOS. No packages are required.

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

Edit [core.cjs](core.cjs) or [src](src/) and rebuild before committing [index.html](index.html). The diff check detects a stale generated page on a clean checkout. Include a minimal synthetic example in a bug report.

[Tests](tests/) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

[0BSD](LICENSE)
