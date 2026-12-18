# 医学实验动物学 · 考试题库 + Edge 自动答题扩展

[在线演示（GitHub Pages）](https://vicsm.github.io/lab-animal-exam-bank/) · [查看题库页面](https://vicsm.github.io/lab-animal-exam-bank/bank.html)

本仓库收录 255 道实验动物学题目（含答案与三级判断依据）、9796 条课程文本，以及 **v0.4.17** 发布版 Edge / Chrome 扩展。

## 安装 / 更新

1. 从本仓库 **`extension/`** 文件夹（或 v0.4.17 release zip）加载：`edge://extensions` → 开发人员模式 → 「加载解压缩的扩展」→ 选 `extension/`。
2. 已装旧版：在 `edge://extensions` 点该扩展的「重新加载」，**再刷新考试页**。
3. 点右下角控制条里的「⚙ 设置」（或工具栏里的扩展图标），在 API 设置页填入自己的 DeepSeek 或 OpenAI API Key，点对应「测试连接」成功后再「保存设置」。
   - Key 只保存本机浏览器 `chrome.storage.local`，不上传到其它服务器。
   - 不配置 Key 时，自动答题会提示先配置；不会把未复核的旧题库答案当成结论。

## v0.4.17（发布版）
- **自动回答模式三选**：不自动回答 / 自动回答 / 自动回答并且自动下一题（默认自动回答）。
- **自动下一题**：仅当当前题已自动选中成功后，等待约 0.7 秒再自动点下一题；最后一题不点交卷。
- **修复独立复核 ok 标志**：命中题库也走模型独立复核，成功后正确显示「独立复核一致」。

## v0.4.2（发布版）
- **设置页**：①选 DeepSeek 只显示 DeepSeek 配置；选 OpenAI/GPT 只显示 OpenAI 配置，提示文字随之切换。
- **新默认模型**：DeepSeek-V4.1-Flash（API `deepseek-flash`）；GPT-6.3 Astra（API `gpt-6.3-astra`）。

- **完全脱离本机数据源**：不再调用 `127.0.0.1:3080` 的 DSH host。题库和课程文本全部从 GitHub 源头加载（jsDelivr CDN → GitHub API contents 回退）。
- **没有内置题库、课程文本**（发布版 `extension/` 目录已删除 `bankmod.js` / `course-chunks.jsonl`）。
- **自备模型 API**：DeepSeek（`https://api.deepseek.com/chat/completions`，默认 `deepseek-flash`）或 OpenAI/GPT（`https://api.openai.com/v1/chat/completions`，默认 `gpt-6.3-astra`）；设置页可改模型名。
- **测试连接**：设置页每个厂商有独立测试按钮，显示成功/HTTP 错误/超时；测试不写回考试。
- **答案先查 GitHub 题库，再独立复核**：按选项文字映射答案字母（同题干不同选项顺序不会套错）；即使原题命中，也会调用模型复核并给出每项 support 支持度（≥85% 硬选，60–84% 边界加选，<60% 不选）。
- **三级依据**：① 原题/相似题（仅供参考）→ ② 课程文本原文 → ③ 可靠网络信源（附 URL）。
- 自动答题默认开，可在右下角关闭；支持重新识别、重做、手动选择题型。
- v0.4.6 起新题自动提交 GitHub；`/add` 会先查重并更新 data/questions.json 与 docs/bank.js。
- 成绩页自动保存成绩到本机扩展存储。

## 目录

| 路径 | 说明 |
|---|---|
| `extension/` | v0.4.17 发布版扩展（Manifest V3） |
| `data/questions.json` | GitHub 题库源文件（255 题） |
| `data/course-chunks.jsonl` | 课程文本 9796 块 |
| `docs/` | GitHub Pages 演示站 + bank 题库查看页 |
| `host-plugin/` | 本地 DSH 插件（开发用，发布版扩展不再依赖） |
| `scripts/` | Issue 入库 workflow 等开发脚本 |

## 声明

题目和答案来自个人考试记录与课程资料整理，不是官方标准答案；请以课程教材和任课老师为准。使用本扩展请遵守考试规则。
