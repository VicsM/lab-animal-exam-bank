# exam-bank · 实验动物学题库（DSH 后台）

> 题库 UI 已经移到考试系统页面：见 [../exam-bank-extension/README.md](../exam-bank-extension/README.md)。
> 之前放在 DSH 输入框下方的浮窗已停用（`client.js` 已变为 no-op），本插件只作为后台保留。

本地 DSH Host 插件：提供 3 个工具与 HTTP API。题库来自已保存的《实验动物学》84 题记录（个人整理，答案不保证正确）。

## 目录

- `index.js` — Host 插件：3 个工具 + `/plugins/exam-bank/api`
- `client.js` — 已停用（空模块，不再在 DSH 页面渲染浮窗）
- `lib/core.js` — 题库搜索、匹配、模型作答解析（纯函数）
- `data/questions.json` — 84 题及参考答案
- `locale/{en,zh}.json`, `icon.svg`, `docs/DETAIL.md` — DSH 插件信息
- `cordis.patch.yml` — DSH bundle patch
- `scripts/smoke.mjs` — 不启动 DSH 的纯逻辑自检

## 供考试页扩展使用的 API（前缀 `/plugins/exam-bank/api`）

- `GET /summary` — 题量统计
- `GET /search?q=血压&type=single&limit=8` — 搜索
- `GET /question?number=24` — 按题号取题
- `POST /ask`（同源）/ `GET /ask?question=...`（扩展 Origin 可用）— 先查题库，未命中则用当前模型作答

## 模型

`/api/ask` 和 `exam_bank_answer` 使用当前会话配置的默认模型：`ctx.agentDefaultModel.currentSelection()` → `ctx.llm.stream(...)`。没有额外 API key。实测 `deepseek-flash` 约 1–2 秒返回。

## 自检

```powershell
node exam-bank\scripts\smoke.mjs
```

## 注意

本地题库与模型答案都不是官方标准答案，仅用于快速参考。HTTP API 为 anonymous，仅适合本机使用；DSH WebServer 会对带 chrome-extension Origin 的 POST 返回 403，因此扩展走 GET `/ask?question=`。
