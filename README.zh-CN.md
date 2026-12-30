<div align="center">

<img src="assets/banner.zh-CN.svg" width="100%" alt="CsvColumnBridge · 每一列，都有去向。">

[English](README.md) · **简体中文** · [下载 ZIP](https://github.com/llwwx/CsvColumnBridge/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/CsvColumnBridge/actions/workflows/ci.yml) · [反馈问题](https://github.com/llwwx/CsvColumnBridge/issues)

**离线映射 CSV 列名和数据类型，定位被拒的行，导出适合电子表格的文本。**

</div>

> **1 分钟上手** · [下载并解压](https://github.com/llwwx/CsvColumnBridge/archive/refs/heads/main.zip)，双击 [index.html](index.html)，选择 **Example B · Invalid score**。全程离线。
>
> 导入表格前，将 `score` 映射为数值列 `confidence`。示例 A 保留带引号的换行并导出两行。示例 B 的第 **2** 条记录因 `no` 转换失败，另一行的 `=1+1` 在安全模式下加上前置单引号。

需要逗号分隔的表头和显式类型，工具不执行公式。 [查看输入](examples/variant.json) · [核对结果](examples/mapping-audit.json)

<a href="assets/demo.png"><img src="assets/demo.png" alt="CSV 的 sample、score、remark 分别映射到 id、confidence、note。" width="100%"></a>

<div align="center">

[使用场景](#使用场景) · [快速开始](#快速开始) · [计算方法](#计算方法) · [输入与输出](#输入与输出) · [适用边界](#适用边界) · [开发验证](#开发验证) · [许可](#许可)

</div>

## 使用场景

表格看起来整齐，导入下游系统时依然可能出错。这里既有自由文本和小数分数，也有必须按文本保留的编号。

- 按逗号直接切分会让带引号的备注错列。
- 单元格内的换行会让物理行号与记录号错位。
- 浮点舍入可能让小数看起来像整数。

<img src="assets/concept.zh-CN.svg" alt="允许跳过无效行后，报告仍保留错误记录。" width="960">

## 快速开始

1. [下载并解压 ZIP](https://github.com/llwwx/CsvColumnBridge/archive/refs/heads/main.zip)，在解压目录内双击 [index.html](index.html)。页面可独立离线运行，无需安装 Node.js、注册账号或启动服务器。
2. 选择 **Example B**。第 2 条记录转换失败，第 3 条仍可导出到 `mapped.csv`，疑似公式的备注前会加单引号。将 `skip_invalid` 改为 `false` 再运行即可阻止导出。粘贴新 CSV 后点击 **Use CSV text**。
3. 用 **Open JSON** 载入本地 JSON，也可展开 **Advanced JSON input** 修改输入。点击 **Analyze**，再用 **Download report** 保存 `report.json`。有可导出的结果时，点击 **Export CSV** 另存 `mapped.csv`。

**读图提示** · 顺着连线核对原始列和目标类型。切换至 **Example B**，对照未通过的分数和导出时会被转义的备注。

[示例 A](examples/fixture.json) · [示例 B](examples/variant.json) · [浏览器截图](assets/demo.png)

<img src="assets/demo.zh-CN.svg" alt="Node.js · variant.json · 通过校验的记录 · 示例 B" width="960">

### 逐列核查转换情况

在 **Example B** 下点击 **Save mapping-audit.json**，即可单独下载[示例明细](examples/mapping-audit.json)。**Download report** 仍导出原版 v1 报告。

审计会统计同一行中每个转换失败的单元格，原报告仍仅列该行首个失败原因。列统计包括列数正确但被拒绝的记录。列数不符的记录单列。数据记录从表头后的第 2 条起算，引号内换行仍算同一条。`escaped` 只计拒绝整行之前转义的文本单元格。

用 Node.js 22 或更高版本在仓库根目录调用 `auditMappings`，核对示例 B 的 `columns[1].first_invalid`，预期输出 `2`。

```sh
node -p "require('./core.cjs').auditMappings(require('./examples/variant.json')).columns[1].first_invalid"
```

## 计算方法

解析器识别引号、双引号转义和字段内换行。表头是第 1 条记录，转换错误从第 2 条逻辑记录开始编号。引号未闭合或映射无效会中止整次分析。

`safe` 模式会为去掉前导空白后以公式符号开头，或原本以制表符、换行符开头的文本和表头添加单引号。转义后重名须重新命名。`raw` 模式按原文导出，便于程序导入。

示例 A 把 `sample,score,remark` 映射到 `id,confidence,note`。两条记录均通过校验，第一条备注含逗号，第二条含换行。

在仓库根目录使用 Node.js 22 或以上版本运行以下命令。

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), 'safe').summary)"
```

可把以下代码保存为仓库根目录的 `check.cjs`，运行 `node check.cjs` 接入 CI。断言针对示例 A，换数据时应相应调整。

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, 'safe');
console.log(r.summary);
if (r.summary.invalid !== 0 || !r.summary.export_ready) process.exitCode = 1;
```

## 输入与输出

| 字段 | 约束 |
| --- | --- |
| `csv` | 逗号分隔，表头非空且唯一，支持 CRLF 或 LF，至多 2,000,000 个 UTF-16 码元、50,000 条数据记录。 |
| `mappings` | 按导出顺序列明 `source`、唯一 `target` 和 `type`。类型可为 `text`、有限 `number` 或精确安全整数 `integer`。 |
| `skip_invalid` | 布尔值。设为 `true` 时只导出有效行。 |

**Text output policy** · `safe` · `raw`. 网页初始值为 `'safe'`，API 默认值为 `'safe'`。

示例 A 是完整的输入对象。调用 `analyze` 时把控件值作为第二个参数传入。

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

[预期报告](examples/fixture.report.json) 的版本为 `schema_version: 1`，包含 `summary`、`details` 和 `artifact`。`details` 包含表头、有效行和错误。两张预览表各显示至多 30 行。允许导出时 `artifact` 包含全字段加引号的 CRLF CSV，否则为 `null`。

## 适用边界

工具按声明类型校验，不执行公式。各表格软件的导入规则有差异，打开外部数据前请复核文本。浮点数存在精度限制，长编号宜保留为文本。

示例使用合成数据。浏览器打开的文件上限为 3,000,000 字节。输入在当前标签页内处理，导出的报告可能包含输入值。请使用唯一的 JSON 键和有限数值。编辑器使用 JavaScript 的 `JSON.parse`，重复键只保留最后一个值。

## 开发验证

<img src="assets/badges.zh-CN.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) 覆盖 Linux、Windows、macOS 及 Node.js 22、24，无需安装第三方包。

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

修改 [core.cjs](core.cjs) 或 [src](src/) 后，重新生成并一同提交 [index.html](index.html)。在干净的检出目录运行上述检查，可发现生成页与源码不同步的问题。反馈问题时请附最小合成示例。

[测试](tests/) · [贡献指南](CONTRIBUTING.md) · [更新记录](CHANGELOG.md)

## 许可

[0BSD](LICENSE)
