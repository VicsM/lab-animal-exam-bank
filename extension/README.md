# 实验动物学题库 · 考试页浮窗（发布版 v0.4.3）

Edge / Chrome 扩展：在 `lac1.jnu.edu.cn` 考试页（及 GitHub Pages 演示页）悬浮显示题目、自动作答、展示三级判断依据。

## 安装

1. 解压发行包，或克隆仓库 `https://github.com/VicsM/lab-animal-exam-bank`。
2. 打开 `edge://extensions`（Chrome 为 `chrome://extensions`），打开「开发人员模式」。
3. 点「加载解压缩的扩展」，选择本目录（`extension/`）。
4. 点浏览器工具栏里的扩展图标，或点考试页右下角控制条里的「⚙ 设置」，打开 **API 设置**。

## 必须配置自己的模型 API

本版不再依赖本机 DSH / 127.0.0.1 的 host 服务。模型调用使用**你自己的 API Key**：

- DeepSeek：`https://api.deepseek.com/chat/completions`，默认模型 `deepseek-flash`（DeepSeek-V4.1-Flash）
- OpenAI / GPT：`https://api.openai.com/v1/chat/completions`，默认模型 `gpt-6.3-astra`（GPT-6.3 Astra）

设置页的模型厂商单选会决定下方显示哪一家：选 DeepSeek 只显示 DeepSeek 配置，选 OpenAI / GPT 只显示 OpenAI 配置，提示文字也会随之变化。

在设置页填入 Key → 点对应厂商的「测试连接」→ 成功后再点「保存设置」。
Key 只保存在本机 `chrome.storage.local`，不会上传到其他服务器；答题时只把当前题目文本发给所选模型厂商。
没有配置 Key 时，自动答题会提示先配置 API Key（不会把未复核的旧题库存答当作结论）。

## 数据来源（GitHub 源头）

- 题库：`https://cdn.jsdelivr.net/gh/VicsM/lab-animal-exam-bank@main/data/questions.json`
- 课程文本：`.../data/course-chunks.jsonl`
- 首选 jsDelivr CDN，失败时回退到 `https://api.github.com/repos/VicsM/lab-animal-exam-bank/contents/data/...`。

扩展不内置题库、课程文本或本机状态；新装用户会直接从 GitHub 拉取最新版。
发布版题库为只读，不会替用户写 GitHub 或提交 Issue；/add 只做本地查重并提示。

## 使用

- 页面右下角：**自动回答模式（三选）**：不自动回答 / 自动回答 / 自动回答并且自动下一题（默认「自动回答」）；**题型：自动/单选/多选/判断**、**重新识别并出答案**、**重做**、**⚙ 设置**。
- 自动回答：识别当前页面题目 → 查 GitHub 题库（按选项文字映射答案字母）→ **命中题库也要独立复核** → 按题目显示三级依据 → 自动勾选。
- 选「自动回答并且自动下一题」时，当前题自动选中成功后会等待约 0.7 秒再自动点「下一题」；到最后一题不会自动交卷。
- 三级依据：① 原题命中 / 相似题（仅供参考）→ ② 课程文本候选 → ③ 可靠网络来源（高校/政府/权威域名，附 URL）。
- 独立复核：即使命中题库，也会调用你配置的模型按课程原文重答并给每个选项 supports 分数（≥85% 硬选、60–84% 边界加选、<60% 不选）。
- 多选题少于 2 个字母会重新核对；仍有解析与依据，交给人工补选。
- 手动改选项后不用刷新会自动保存到考试后台；成绩页自动记录到本机扩展存储（chrome.storage.local）。

## 文件

- `manifest.json` — v0.4.3（含 API 设置页、存储权限、GitHub/CDN/模型域名权限）
- `options.html` / `options.js` — DeepSeek & OpenAI Key 设置、测试连接、保存
- `background.js` — GitHub 数据加载、模型直调、独立复核、三级依据、本机成绩存储
- `core.js` / `evidence.js` — 题干/选项匹配、相似题、证据、支持度逻辑
- `content.js` — 考试页浮窗、三选自动回答模式（含自动下一题）、答案勾选、三级依据渲染

## 已知限制

- 需要用户自行注册并支付/使用 DeepSeek 或 OpenAI API；本扩展不提供、不内置任何 Key。
- 数据网络依赖 GitHub/CDN 连通；部分网络下 jsDelivr 可能慢，自动回退 GitHub API。
- 未配置 Key 或独立复核失败时会停止自动选答并显示原因。
- 仅用于个人学习/自测，请遵守考试规则。
