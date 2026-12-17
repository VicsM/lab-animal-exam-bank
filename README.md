# 医学实验动物学 · 考试题库 + Edge 自动答题扩展

[在线演示（GitHub Pages）](https://vicsm.github.io/lab-animal-exam-bank/) · [下载 v0.3.4 离线扩展](https://github.com/VicsM/lab-animal-exam-bank/releases/download/v0.3.4/exam-bank-extension-v0.3.4.zip) · [安装](#安装) · [查看全部题库（218 题）](https://vicsm.github.io/lab-animal-exam-bank/bank.html)

这个仓库收录两场实验动物学考试的 **218 道**已记录题目（84 + 69 条去重合并），以及给 Edge 用的考试页浮窗扩展。扩展内置 218 题和 5346 条课程文本，自动识别当前题、显示完整题目与三级判断依据、自动勾选选项。

> 题目与答案来自个人考试记录和课程资料整理，**不是官方标准答案**。演示站仅用于展示插件效果。

## 安装

1. 下载 [v0.3.4 离线扩展 zip](https://github.com/VicsM/lab-animal-exam-bank/releases/download/v0.3.4/exam-bank-extension-v0.3.4.zip) 并解压，或 `git clone` 本仓库。
2. 打开 Edge 的 `edge://extensions` → 打开「开发人员模式」→「加载解压缩的扩展」→ 选本仓库的 **`extension/`** 文件夹。
3. 打开[在线演示](https://vicsm.github.io/lab-animal-exam-bank/)（或本机的 `http://127.0.0.1:8766/`），进入考试页即可看到右下角的「题库 218」。
4. 换题后会自动重新读题；答完点「交卷」可看评分。

如果之前装过旧版，在 `edge://extensions` 里点一下该扩展的「重新加载」，再刷新页面。

## 功能

- **自动读题**：从页面文本中提取题号、题干、选项；MutationObserver 监听换题。
- **内置题库**：218 道题、题型（单选 / 多选 / 判断）、答案、选项。
- **三级判断依据**：
  1. ① 原题 / 相似题（相似题仅供参考，需相似度达标且答案一致才可落定）
  2. ② 课程文本（5346 块，BM25 + 同 section 并行条 + 中文分词覆盖判定）
  3. ③ 权威网络信源（只保留政府 / 高校科研 / 国际权威机构域名，列出 URL 与来源）
- **离线证据**：课程文本、证据检索模块都打包在扩展里，不需要本机服务也能显示 ①/②。
- **未命中**：调用本机 DSH 模型作答（需要本机 `127.0.0.1:3080` 的 DSH 在跑），再由扩展做 ③ 的可靠网搜。
- **新题录入**：见下方「提交新题」。

## 目录

| 路径 | 说明 |
|---|---|
| `extension/` | Edge Manifest V3 扩展（v0.3.4）。加载这个文件夹即可用 |
| `data/questions.json` | 题库源文件（218 题） |
| `data/course-chunks.jsonl` | 课程文本 5346 块 |
| `docs/` | GitHub Pages 用的演示站 |
| `host-plugin/` | DSH 本机插件（模型作答 + 题库 API，可选） |
| `scripts/ingest-issue.mjs` | 把新题 Issue 写回题库的脚本 |
| `.github/` | Issue 表单 + Actions 工作流 |

## 提交新题（GitHub）

点仓库的 **Issues → New issue →「提交新题」**，按表单填：题干、题型、选项、答案。

提交后 GitHub Actions 会自动：

1. 解析表单，去重；
2. 追加到 `data/questions.json`；
3. 同步生成 `extension/bankmod.js` 和 `docs/bank.js`；
4. 在 Issue 里回复并关闭（校验失败会回复原因，不关闭）。

> 运行者需要有 Issues 提交权限。工作流使用仓库自带的 `GITHUB_TOKEN`，不需要额外的个人 token。

## 截图

![三级依据](docs/preview-evidence-q7-fixed-bottom.png)

## 声明

- 题目、答案均为个人整理，不保证无误；请以课程教材和任课老师为准。
- 课程文本只用于本仓库的检索展示；版权归原课程/原作者所有。
