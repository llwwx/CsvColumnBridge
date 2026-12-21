# CsvColumnBridge · CSV 列映射与验证工作台

![实际浏览器界面](assets/demo.png)

下载仓库并直接双击 `index.html`。无需服务器、网络、安装依赖、GPU 或 API 密钥。载入本地 JSON、编辑参数、点击 Analyze；实时切换分析控件，下载 JSON 报告。若工具产生可导出的文件，可通过 Download artifact 保存。

输入字段、算法及适用边界见 [英文文档](README.md)；examples 中为人工构造的可复现示例。开发与测试：Node.js 22+，运行 `npm test` 和 `npm run build`。0BSD 许可证。

整数映射仅接受数学意义上精确且在 JavaScript 安全整数范围内的十进制数（支持精确指数写法）；不会将非整数四舍五入后当作合法整数。防公式转义后若两个目标列名相同，将拒绝导出，请重命名目标列或改用原始模式。原始模式不适合直接打开不可信的电子表格输入。
