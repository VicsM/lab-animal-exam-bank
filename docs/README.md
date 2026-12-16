# 实验动物学 · 在线模拟考试（演示站）

这是给扩展「考试页浮窗」演示用的本地仿考试系统，纯静态文件，无依赖。

## 启动

```
C:\Program Files\Python39\python.exe -m http.server 8766 --bind 127.0.0.1 --directory exam-demo-site
```

然后打开 http://127.0.0.1:8766/index.html 。

- 快速演示：12 题（单选/多选/判断各 4），10 分钟。
- 全真模拟：84 题（单选 44/多选 16/判断 24），60 分钟。
- 新题挑战：10 题，不在 153 题题库内；扩展自动读题后调用当前 DSH 模型作答，20 分钟。
- 前两套来自 `exam-bank/data/questions.json` 的 153 题个人整理题库；页面会自动识别并勾选答案。
- 交卷后有确认框和本地评分，仅作为演示，不构成真实考试。

## 文件

- `index.html` — 首页
- `examStart.html` — 仿考试页（题号/题干/选项/上一题下一题按钮结构与自动读题匹配）
- `exam.js` — 切题、答题卡、计时、交卷评分
- `bank.js` — window.EXAM_BANK（153 题）
- `unseen.js` — window.EXAM_UNSEEN（新编 10 题，题库搜不到）
- `style.css` — 样式
- `preview-auto.png` — 无界面 Edge 自动作答后“交卷完成 100 分”的截图
- `preview-unseen.png` — 新题挑战 10/10 满分截图（模型逐题作答并自动勾选）
- `preview-evidence.png` / `preview-evidence-web.png` — 整题 + 三级判断依据（课程文本 / 权威网络信源）截图
- `preview-evidence-original.png` — ① 原题命中 + ② 课程文本交叉验证的截图
- `preview-evidence-result.png` — 带三级依据的新题挑战 10/10 满分截图

> 该模拟站若要被扩展自动作答，需在 edge://extensions 把扩展重新加载到 v0.3.1（manifest 已包含 127.0.0.1:8766 的 matches）。

## 三级依据

自动作答时，扩展会先展示【完整题目】（题干 + 全部选项），再按顺序给出：①原题/相似题；②课程 TXT 的 BM25 候选段落及是否覆盖答案；③前两级落不定时才用可靠网络信源（仅政府、高校科研、国际权威机构域名，附 URL 和摘录）。
