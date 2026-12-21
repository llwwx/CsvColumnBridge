# CsvColumnBridge

[![CI](https://github.com/llwwx/CsvColumnBridge/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/llwwx/CsvColumnBridge/actions/workflows/ci.yml)

> Transform messy exports into a checked downstream schema.

![Actual local browser screenshot](assets/demo.png)

[中文说明](README.zh-CN.md) · [Open index.html](index.html) · [Example A](examples/fixture.json) · [Example B](examples/variant.json)

## Quick start

Download this repository and open `index.html` with a modern browser. No server, build step, account, API key or GPU is needed. Paste raw text directly with the dedicated editor, or open a local JSON file or paste/edit data, select the analysis control, then download the JSON report. If the operation produces a file (e.g. CSV, SVG or merged text), **Download artifact** saves it separately.

## Input contract

csv string with comma delimiter, RFC-style double quotes and CRLF/LF; mappings [{source,target,type}] with type text, number or integer. Reject malformed rows and invalid conversions or skip them using policy.

## Boundaries

Does not evaluate formulas or infer data types. Output CSV is text; if spreadsheet-safe mode enabled, leading formula-like text is prefixed with apostrophe. Numeric fields remain numeric. Integer mappings accept only decimal spellings that represent an exact JavaScript safe integer (including exact exponent notation); they reject fractions that would round to integers. If formula protection makes two target headers identical, rename a target or select raw mode. Raw mode is intended for machine processing, not untrusted spreadsheet imports.

Data is synthetic in the examples. Everything runs locally, no network requests or persistent storage. JSON numbers use JavaScript number semantics.

## Development

Node.js 22+; no dependencies.

```sh
npm test
npm run build
```

The shipped HTML inlines `core.cjs` and the UI source; regenerate it after changes. `core.cjs` exposes the domain analyzer and render function for Node consumers. Contributions with reproducible counterexamples are welcome.

License: 0BSD.
