<div align="center">

<h1>CsvColumnBridge</h1>

<p><strong>CSV 列映射与数据验证工作台</strong></p>

<p>显式类型 · 本地校验 · 电子表格安全导出</p>

<p>
  <a href="https://github.com/llwwx/CsvColumnBridge/actions/workflows/ci.yml"><img src="https://github.com/llwwx/CsvColumnBridge/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22+ for development"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-0BSD-475569?style=flat-square" alt="0BSD license"></a>
  <img src="https://img.shields.io/badge/offline-local%20first-0D9488?style=flat-square" alt="Offline, local first">
</p>

<p><a href="README.md">English</a> · <strong>简体中文</strong> · <a href="https://github.com/llwwx/CsvColumnBridge/archive/refs/heads/main.zip">下载源码 ZIP</a> · <a href="examples/">示例</a> · <a href="tests/">测试</a></p>

<img src="assets/demo.png" alt="CSV 列映射与数据验证工作台" width="900">

</div>

## 在 CSV 进入下游流程前发现问题

业务或科研数据导出中，带引号的逗号、跨行字段、列名错配和静默数值舍入都可能导致误读。CsvColumnBridge 将列映射和转换策略显式化，并记录未通过校验的数据行。

| 能力 | 输出 |
|---|---|
| 显式列结构 | 按源列 → 目标列选择、重命名、排序 |
| 类型转换 | 文本、有限数值和精确安全整数 |
| 数据校验 | 无效记录序号及具体原因 |
| 导出策略 | 发现错误时阻止导出，或仅导出合法记录 |
| 本地处理 | CSV 文件和 JSON 报告，无需上传、账号或运行时依赖 |

## 一分钟上手

1. [下载源码 ZIP](https://github.com/llwwx/CsvColumnBridge/archive/refs/heads/main.zip) 并解压。
2. 用现代浏览器打开解压后的 `index.html`。GitHub 文件预览仅展示源码，不能直接运行页面。
3. 选择示例、在原始 CSV 编辑器中粘贴内容并点击 **Use CSV text**，或载入 JSON 文件。修改映射并点击 **Analyze**。
4. 使用 **Download artifact** 保存转换后的 CSV，使用 **Download report** 保存校验报告。

浏览器运行不需要 Node.js、服务器、API 密钥或 GPU。Node.js 22+ 仅用于开发及程序化调用。

## 可复现实例

打开[干净样例](examples/fixture.json)，或在 JSON 编辑器粘贴：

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

输出列为 `id, confidence, note`，**2 条记录均有效**，正确保留引号字段中的逗号和换行。[异常样例](examples/variant.json) 同时包含无效数值及公式样文本：

| 样例 | 有效/总记录 | 无效 | 导出 |
|---|---:|---:|---|
| 干净 | 2 / 2 | 0 | 可导出 |
| 异常（跳过无效） | 1 / 2 | 1 | 只导出有效记录 |
| 异常（禁止无效） | 1 / 2 | 1 | 阻止导出 |

表中数值为随仓库提供的合成样例实际输出，并非性能吞吐量测试。

## 输入约定与安全导出

- `csv`：逗号分隔文本，支持 CRLF/LF、双引号转义；首行为非空且唯一的列名。
- `mappings`：有序映射对象数组，字段包括 `source`、`target`、`type`，类型为 `text`、`number`、`integer`；目标列名不得重复。
- `skip_invalid`：布尔值。整个 CSV 无法解析或映射非法时直接拒绝；单行错误按逻辑记录编号报告，首条数据记录编号为 2。
- 电子表格安全模式会对公式样文本及前导控制换行加单引号，并拒绝转义后目标列重名。原始模式保留文本，适合机器处理，不适合直接导入不可信电子表格。
- 整数映射支持数学意义上精确的十进制安全整数及指数写法，拒绝舍入后成为整数的非整数；普通数值采用 JavaScript 浮点语义。

工具不推断数据类型、不计算公式，也不是 Excel 工作簿格式校验器。安全模式是一种防护措施，不保证所有表格导入器均具有相同行为。

## Node.js 程序化调用

在解压后的仓库目录运行：

```bash
node -e "const {analyze}=require('./core.cjs'); console.log(analyze(require('./examples/fixture.json')).summary)"
```

`analyze(input, mode = "safe")` 返回 `schema_version`、`summary`、`details` 与 `artifact`，导出受阻时后者为 null，否则包含文件名、MIME 类型和内容。

## 开发与验证

```bash
npm test
npm run build
npm pack --dry-run
```

可分发 HTML 内嵌 `core.cjs` 与 UI 源码，修改源码后重新构建。测试覆盖引号字段、导出策略、精确整数、公式样文本、转义后列名冲突及确定性结果。[持续集成](.github/workflows/ci.yml) 在 Linux、Windows 和 macOS 上测试 Node.js 22、24，核对生成的 HTML 与打包内容。

欢迎通过 [Issues](https://github.com/llwwx/CsvColumnBridge/issues) 提供最小可复现数据和映射（优先合成样例或脱敏数据）。参阅[贡献指南](CONTRIBUTING.md)、[变更记录](CHANGELOG.md)和 [0BSD 许可证](LICENSE)。
