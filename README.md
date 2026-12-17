# 医学实验动物学 · 考试题库 + Edge 自动答题扩展

[在线演示（GitHub Pages）](https://vicsm.github.io/lab-animal-exam-bank/) · [查看全部题库（218 题）](https://vicsm.github.io/lab-animal-exam-bank/bank.html)

本仓库收录 218 道实验动物学题目（含答案、来源与三级判断依据）、5346 条课程文本，以及 Edge 用的考试页浮窗扩展。

## 安装 / 更新

1. 从本仓库的 **`extension/`** 文件夹（或 v0.3.6 离线 zip）加载：`edge://extensions` → 开发人员模式 → 「加载解压缩的扩展」→ 选 `extension/`。
2. 已装旧版：在 `edge://extensions` 点该扩展的「重新加载」，再刷新考试页或演示页。

## v0.3.6 功能

- **自动答题开关**：右下角控制条的「自动答题：开/关」，默认开；关闭后翻题不会自动作答，也不会勾选。状态存 localStorage。
- **识别并作答**：点按钮即识别当前页面的完整题干和选项，作答并自动勾选；自动开关关闭时也可以手动用。
- **不再显示「题库 218」胶囊**：原来的浮动按钮/搜索面板已移除，只保留右下角控制条。
- **自动读题**：MutationObserver 监听换题，从页面文本提取题号、题干、选项。
- **答案按选项文字映射**：同题干但选项顺序不同的题（如第 2 题 vs 第 9 题）按 option text 重映射字母，对不上回退模型。
- **三级判断依据**：① 原题/相似题（仅参考） → ② 课程文本原文（BM25 + 同 section 并行） → ③ 政府/高校/国际权威网络信源（附 URL）。
- **新题自动入库**：新题会写入本地题库并同步到 GitHub（见 `exam-bank-auto-sync.mjs` / Actions）。

## 目录

| 路径 | 说明 |
|---|---|
| `extension/` | Edge Manifest V3 扩展（v0.3.6） |
| `data/questions.json` | 题库源文件（218 题） |
| `data/course-chunks.jsonl` | 课程文本 5346 块 |
| `data/scores.json` | 成绩记录 |
| `docs/` | GitHub Pages 演示站 + bank.html 全题库查看页 |
| `host-plugin/` | DSH 本机插件（模型作答 + 题库 API） |
| `scripts/ingest-issue.mjs` | 把新题 Issue 写回题库的脚本 |

## 声明

题目和答案来自个人考试记录与课程资料整理，不是官方标准答案；请以课程教材和任课老师为准。
