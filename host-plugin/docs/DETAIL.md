# 实验动物学题库 · 后台插件说明

> 2026-12-15 更新：用户指出题库应显示在 **考试系统页面**。浮窗随后改为浏览器扩展
> `../exam-bank-extension/`（已装入 Edge，`https://lac1.jnu.edu.cn/*` 右下角「题库 84」）。
> DSH 输入框下方的旧面板已撤掉，本插件仅保留后台 API 与 3 个 Agent 工具。

数据：一次实验动物学考试记录，84 题（单选 44、多选 16、判断 24）；
个人整理，**不是官方标准答案**。

## API（`/plugins/exam-bank/api`）

- `GET /summary`
- `GET /search?q=&type=&limit=`
- `GET /question?number=`
- `POST /ask`（同源）与 `GET /ask?question=`（扩展后台用）
- API 对本机匿名页面开放（`auth: 'anonymous'`），不要暴露到公网。

`GET /ask` 是给扩展的：DSH WebServer 会拒绝带 `chrome-extension://` Origin 的 POST（403），
而扩展 service worker 的 GET 不带该 Origin，所以可用。

## 模型

`answerOne` 对未命中题库的题调用当前会话模型：`agentDefaultModel.currentSelection()` →
`llm.stream(...)`。实测 `deepseek-flash`，扩展“问模型”约 1–2 秒返回。

## 工具

`exam_bank_search`、`exam_bank_answer`、`exam_bank_add`。

## 验证

- `node exam-bank/scripts/smoke.mjs` → `exam-bank core smoke: OK`
- Edge 扩展加载成功（ID `lgmphcaflbfijaacelokjiihmhoifpgn`），在 `lac1.jnu.edu.cn/exam/myExam`
  页面右下角出现「题库 84」，搜索「血压」命中第 24 题（答案 C. 猫），选项展开与“问模型”均通过。
- DSH 页面刷新后不再出现旧「题库」胶囊。

## 限制

当前未接 GitHub 或多用户同步；本地 DSH 必须在 `127.0.0.1:3080` 运行。
