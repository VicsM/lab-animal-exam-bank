import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RESULT = path.join(root, 'ingest-result.txt');
function done(msg) { fs.writeFileSync(RESULT, msg + '\n'); console.log(msg); process.exit(0); }
const body = String(process.env.ISSUE_BODY || '').replace(/\r\n/g, '\n');
const issueUrl = process.env.ISSUE_URL || '';
const issueNo = process.env.ISSUE_NUMBER || '';
const sections = {}; let cur = null;
for (const line of body.split('\n')) {
  const m = line.match(/^###\s*(.+?)\s*$/);
  if (m) { cur = m[1].trim(); sections[cur] = []; continue; }
  if (cur) sections[cur].push(line);
}
const get = (...names) => { for (const k of Object.keys(sections)) for (const n of names) if (k.includes(n)) return sections[k].join('\n').trim(); return ''; };
const clean = (s) => String(s || '').replace(/<!--[\s\S]*?-->/g, '').replace(/_No response_/gi, '').trim();
let stem = clean(get('题干')).replace(/^\s*\d{1,3}\s*[.、．)]\s*/, '').trim();
let typeRaw = clean(get('题型'));
let type = /多选/.test(typeRaw) ? 'multiple' : (/判断/.test(typeRaw) ? 'judgment' : (/单选/.test(typeRaw) ? 'single' : ''));
if (!stem) done('未入库：题干为空。请在 Issue 里编辑「### 题干」后保存。');
if (!type) done('未入库：题型无法识别（需要单选题 / 多选题 / 判断题）。');
let optRaw = clean(get('选项')).replace(/<br\s*\/?>/gi, '\n');
let opts = [];
for (const rawLine of optRaw.split('\n')) {
  const line = rawLine.trim(); if (!line) continue;
  const m = line.match(/^([A-Ha-h])\s*[.、．:：)]?\s*(.+)$/);
  if (m) opts.push({ key: m[1].toUpperCase(), text: m[2].trim() });
}
if (type === 'judgment' && !opts.length) opts = [{ key: 'A', text: '正确' }, { key: 'B', text: '错误' }];
if (opts.length < 2) done('未入库：选项至少要有两行，形如 A. ... / B. ...。');
const seenKeys = new Set(); for (const o of opts) { if (seenKeys.has(o.key)) done('未入库：选项字母重复：' + o.key); seenKeys.add(o.key); }
let ansRaw = clean(get('答案')).normalize('NFKC').toUpperCase();
let ans = [...new Set((ansRaw.match(/[A-H]/g) || []))].sort();
if (!ans.length) done('未入库：答案里没有找到 A-H 的选项字母。');
for (const a of ans) if (!opts.some(o => o.key === a)) done('未入库：答案 ' + a + ' 不在选项字母里。');
if ((type === 'single' || type === 'judgment') && ans.length !== 1) done('未入库：' + type + ' 题只能有一个答案字母。');
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s，。；：、,.?:;!！？()（）'"“”‘’—\-_/]/g, '');
const qfile = path.join(root, 'data', 'questions.json');
const qd = JSON.parse(fs.readFileSync(qfile, 'utf8'));
const dup = (qd.questions || []).find(q => norm(q.stem) === norm(stem));
if (dup) done('已存在：题库第 ' + dup.number + ' 题已有相同题干（' + dup.id + '），未重复入库。');
const newNum = Math.max(...(qd.questions || []).map(q => q.number || 0).concat([0])) + 1;
let newId = 'q' + String(newNum).padStart(3, '0'); if ((qd.questions || []).some(q => q.id === newId)) newId = newId + '-' + Date.now();
const typeLabel = { single: '单选题', multiple: '多选题', judgment: '判断题' }[type];
const answerText = ans.map(k => k + '. ' + (opts.find(o => o.key === k) || {}).text).join('；');
const newQ = { id: newId, number: newNum, type, typeLabel, stem, options: opts, answer: ans, answerText };
const expl = clean(get('解析')); if (expl) newQ.explanation = expl; if (issueUrl) newQ.sourceIssue = issueUrl;
qd.questions.push(newQ); qd.updatedAt = new Date().toISOString();
fs.writeFileSync(qfile, JSON.stringify(qd, null, 2) + '\n');
fs.writeFileSync(path.join(root, 'extension', 'bankmod.js'), 'const BANK = ' + JSON.stringify(qd, null, 2) + ';\nexport default BANK;\n');
fs.writeFileSync(path.join(root, 'docs', 'bank.js'), 'window.EXAM_BANK = ' + JSON.stringify(qd) + ';\n');
done('已入库：第 ' + newNum + ' 题（' + newId + '，' + typeLabel + '），来自 Issue' + (issueNo ? ' #' + issueNo : '') + '。题目：' + stem.slice(0, 60) + '\n答案：' + ans.join('') + '\n题库总数：' + qd.questions.length);
