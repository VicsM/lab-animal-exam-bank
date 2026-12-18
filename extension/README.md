# 实验动物学题库 · 考试页浮窗（v0.4.22 发布版）

在暨南大学实验动物管理系统考试页（https://lac1.jnu.edu.cn/examStart?...）右下角注入控制条。

## 功能

- 自动回答模式（三选一）：不自动回答 / 自动回答 / 自动回答并自动下一题
- 题型：自动 / 单选 / 多选 / 判断；另有「重新识别并出答案」「重做」「设置」按钮
- 三级判断依据 + 独立复核：
  - ① 原题（GitHub questions.json 命中）
  - ② 课程文本（course-chunks.jsonl）
  - ③ 可靠网络信源（仅 edu.cn / gov.cn 等权威域名，360 + m.baidu fallback）
  - ②③ 每次都触发，并一起交给独立复核；若复核与旧题库答案不一致，会通过 GitHub API 回写更新原题答案
- 未知题：先由用户配置的模型作答；按「先提交 GitHub 再自动下一题」的顺序，await 提交完成后才切题；提交失败则不切题
- 题库 / 课程文本源：https://github.com/VicsM/lab-animal-exam-bank
  - data/questions.json
  - data/course-chunks.jsonl（2026-12-18 更新：9796 块）
- API 设置页：自备 DeepSeek / OpenAI API Key（chrome.storage.local）。默认模型 deepseek-flash（DeepSeek-V4.1-Flash）与 gpt-6.3-astra（GPT-6.3 Astra）；按选择的厂商显示对应配置
- GitHub 写入：按用户要求，background 内置 GitHub 写入 token 作为默认回退；设置页可覆盖（只保存在 chrome.storage.local）
  注意：内置 token 会随插件 / zip 被任何人读取，请勿公开发布该压缩包

## 文件

- manifest.json — Manifest V3，版本号见文件
- background.js — GitHub 数据读取、模型调用、独立复核、网络检索、自动回写
- content.js — 考试页浮窗、读题、自动答题、自动下一题
- core.js — 题目解析、匹配、答案提取（support 等）
- evidence.js — 课程文本检索、证据分级、可靠域名过滤
- options.html / options.js — API 设置页
- README.md — 本文件

## 安装 / 更新

1. Edge 打开 edge://extensions，开启「开发人员模式」
2. 「加载解压缩的扩展」 → 选择本目录
3. 更新后：点扩展的「重新加载」，再刷新考试页（F5）重新注入
   （扩展重新加载后旧页面的 content script 会失效，报 Extension context invalidated 时刷新页面即可）


## 测试台账（v0.4.18+）

- 底栏「开始测试并记录本场题目」手动开始台账；之后每道题的题号/题干/选项记入 chrome.storage.local.examBankLedger。
- 出分后按最终得分校准逐题置信度。
- v0.4.22 起每个 attempt 自动上传 GitHub：data/ledger/<attemptId>.json（独立文件，多人不互相覆盖）。
- 也可打开扩展页 ledger.html，查看台账；点「同步最近一场到 GitHub」手动同步。
